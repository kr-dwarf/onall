"""Same-origin integration facade, confined to an isolated test deployment."""

import hmac
import json
import secrets
import time
from pathlib import Path
from threading import Lock
from typing import Literal
from uuid import UUID

import psycopg
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.routes.internal_boundary import read_context
from app.workspace import WorkspaceIdempotencyConflictError
from domain import (
    Conflict, Missing, connect, create_workspace, evaluate, list_workspaces, own_profiles,
    owned_workspace, profile_projection, project_workspace, read_events, update_workspace,
)
from psycopg.rows import dict_row
from serve import ASSETS, CSP

BASE = Path(__file__).resolve().parent
FIXTURES = Path("/demo")
COOKIE = "onall_isolated_session"
SESSION_TTL = 1800
SESSIONS = {}
SESSION_LOCK = Lock()
CREDENTIALS = {
    audience: tuple(
        (f"lab-{actor}", Path(f"/run/secrets/{audience}_{actor}").read_text(encoding="ascii").strip())
        for actor in ("a", "b")
    )
    for audience in ("browser", "mcp")
}
tokens = [token for entries in CREDENTIALS.values() for _, token in entries]
if len(set(tokens)) != len(tokens) or any(len(token) != 64 or any(char not in "0123456789abcdef" for char in token) for token in tokens):
    raise RuntimeError("Invalid or reused isolated credentials")

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "product"])


def failure(status, code):
    return HTTPException(status, detail={"error": code})


@app.exception_handler(psycopg.Error)
def database_error(_request, _error):
    return JSONResponse({"detail": {"error": "storage_unavailable"}}, status_code=503, headers={"Retry-After": "1"})


@app.exception_handler(Missing)
def missing_error(_request, error):
    return JSONResponse({"detail": {"error": str(error)}}, status_code=404)


@app.exception_handler(RequestValidationError)
def request_validation_error(_request, _error):
    return JSONResponse({"detail": {"error": "invalid_request"}}, status_code=422)


@app.exception_handler(WorkspaceIdempotencyConflictError)
@app.exception_handler(Conflict)
def conflict_error(_request, error):
    code = "idempotency_key_conflict" if isinstance(error, WorkspaceIdempotencyConflictError) else str(error)
    return JSONResponse({"detail": {"error": code}}, status_code=409)


@app.middleware("http")
async def response_boundary(request: Request, call_next):
    headers = {
        "Cache-Control": "no-store",
        "Content-Security-Policy": CSP.replace("connect-src 'none'", "connect-src 'self'"),
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
    }
    if request.method == "POST":
        expected = f"http://{request.headers.get('host', '')}"
        if request.headers.get("origin") != expected:
            return JSONResponse({"detail": {"error": "origin_rejected"}}, status_code=403, headers=headers)
    response = await call_next(request)
    response.headers.update(headers)
    return response


def credential_account(audience, provided):
    if len(provided) == 64 and provided.isascii():
        for account, expected in CREDENTIALS[audience]:
            if hmac.compare_digest(provided, expected):
                return account
    raise failure(401, "authentication_required")


def session_account(request: Request):
    token = request.cookies.get(COOKIE)
    with SESSION_LOCK:
        account, deadline = SESSIONS.get(token, (None, 0))
        if deadline > time.monotonic():
            return account
        SESSIONS.pop(token, None)
    raise failure(401, "authentication_required")


def mcp_account(request: Request):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        raise failure(401, "authentication_required")
    return credential_account("mcp", token)


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Login(Payload):
    ticket: str = Field(min_length=64, max_length=64)


class Assessment(Payload):
    program_id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    profile_id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")


class Preparation(Assessment):
    intent: Literal["prepare"]
    request_key: UUID


class Check(Payload):
    type: Literal["check"]
    index: int = Field(ge=0, le=31)
    checked: bool


class Advance(Payload):
    type: Literal["advance"]
    stage: Literal["READY_TO_APPLY", "APPLIED", "COMPLETED"]


class Change(Payload):
    request_key: UUID
    revision: int = Field(ge=0, le=1000)
    event: Check | Advance


# UUID conversion uses Pydantic's JSON decoder while the duplicated-key and
# request-size checks remain the same as the WP-09 boundary.
async def parse(request, schema):
    try:
        return schema.model_validate_json(json.dumps(await read_context(request)))
    except ValidationError:
        raise failure(422, "invalid_request") from None


@app.get("/live")
def live():
    return {"status": "ok"}


@app.get("/ready")
def ready():
    with connect() as conn:
        conn.execute("SELECT id FROM connected.workspaces LIMIT 0")
        conn.execute("SELECT account_id, profile_id, fact, value, source FROM connected.profile_facts LIMIT 0")
    return {"status": "ok"}


@app.post("/v1/connected/session")
async def login(request: Request, response: Response):
    body = await parse(request, Login)
    account = credential_account("browser", body.ticket)
    token = secrets.token_urlsafe(32)
    with SESSION_LOCK:
        now = time.monotonic()
        for old in tuple(SESSIONS):
            if SESSIONS[old][1] <= now:
                SESSIONS.pop(old)
        SESSIONS.pop(request.cookies.get(COOKIE), None)
        if len(SESSIONS) >= 64:
            raise failure(429, "session_limit")
        SESSIONS[token] = (account, now + SESSION_TTL)
    response.set_cookie(COOKIE, token, max_age=SESSION_TTL, secure=True, httponly=True, samesite="strict")
    return {"status": "ok"}


@app.post("/v1/connected/logout")
def logout(request: Request, response: Response):
    with SESSION_LOCK:
        SESSIONS.pop(request.cookies.get(COOKIE), None)
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")
    return {"status": "ok"}


@app.get("/v1/connected/profiles")
def profiles(account: str = Depends(session_account)):
    return {"profiles": profile_projection(own_profiles(account))}


async def assessment_body(request: Request):
    return await parse(request, Assessment)


async def preparation_body(request: Request):
    return await parse(request, Preparation)


async def change_body(request: Request):
    return await parse(request, Change)


@app.post("/v1/connected/assessment")
def assessment(body: Assessment = Depends(assessment_body), account: str = Depends(session_account)):
    return evaluate(account, body.program_id, body.profile_id)[-1]


@app.post("/v1/connected/workspaces")
def prepare(body: Preparation = Depends(preparation_body), account: str = Depends(session_account)):
    return {"id": create_workspace(account, body.program_id, body.profile_id, body.request_key)}


@app.get("/v1/connected/workspaces")
def workspaces(account: str = Depends(session_account)):
    return {"workspaces": list_workspaces(account)}


@app.get("/v1/connected/workspaces/{workspace_id}")
def workspace(workspace_id: UUID, account: str = Depends(session_account)):
    with connect(row_factory=dict_row) as conn:
        row = owned_workspace(conn, account, workspace_id)
        return project_workspace(row, read_events(conn, workspace_id))


@app.post("/v1/connected/workspaces/{workspace_id}/events")
def change(workspace_id: UUID, body: Change = Depends(change_body), account: str = Depends(session_account)):
    return update_workspace(account, workspace_id, body.request_key, body.revision, body.event.model_dump())


@app.get("/v1/connected/mcp/workspaces")
def mcp_workspaces(account: str = Depends(mcp_account)):
    rows = list_workspaces(account)
    return {"workspaces": [{key: row[key] for key in ("id", "title", "stage")} for row in rows]}


@app.get("/v1/connected/mcp/workspaces/{workspace_id}")
def mcp_workspace(workspace_id: UUID, account: str = Depends(mcp_account)):
    row = workspace(workspace_id, account)
    return {key: row[key] for key in ("id", "title", "stage")}


@app.get("/v1/connected/mcp/programs/{program_id}/eligibility")
def mcp_eligibility(program_id: str, account: str = Depends(mcp_account)):
    profile = own_profiles(account).personal
    result = evaluate(account, program_id, profile.profile_id)[-1]
    return {"mode": result["mode"], "decision": result["decision"]}


@app.get("/")
def index():
    html = (FIXTURES / "index.html").read_text(encoding="utf-8")
    html = html.replace("connect-src 'none'", "connect-src 'self'")
    html = html.replace("<script src=\"app.js\" defer></script>",
                        '<link rel="stylesheet" href="/connected.css"><script src="/connected.js" defer></script><script src="app.js" defer></script>')
    return HTMLResponse(html)


@app.get("/{filename}")
def static(filename: str):
    if filename in {"connected.js", "connected.css"}:
        return FileResponse(BASE / filename)
    asset = ASSETS.get(f"/{filename}")
    if not asset or filename == "index.html":
        raise failure(404, "not_found")
    return FileResponse(FIXTURES / asset[0], media_type=asset[1])
