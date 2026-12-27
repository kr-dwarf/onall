"""Read-only MCP access to the isolated, authenticated API."""

import json
import os
import time
from pathlib import Path
from typing import Annotated, Literal
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener
from uuid import UUID

from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel, Field

mcp = FastMCP("ON:ALL isolated workspace")
HOST = os.environ.get("ONALL_MCP_TRANSPORT_HOST", "127.0.0.1")
if HOST not in {"127.0.0.1", "product"}:
    raise RuntimeError("Invalid isolated MCP API host")
ROOT = f"http://{HOST}:8000/v1/connected/mcp"
MAX_RESPONSE = 65536


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *_args, **_kwargs):
        return None


OPENER = build_opener(ProxyHandler({}), NoRedirect())


class WorkspaceSummary(BaseModel):
    id: UUID
    title: str
    stage: str


class WorkspaceList(BaseModel):
    workspaces: list[WorkspaceSummary]


class EligibilitySummary(BaseModel):
    mode: Literal["isolated-fixtures"]
    decision: Literal["MATCH", "NO_MATCH", "UNKNOWN"]


def get(path=""):
    token = Path("/run/secrets/mcp_a").read_text(encoding="ascii").strip()
    request = Request(ROOT + path, headers={"Authorization": f"Bearer {token}", "Accept": "application/json"})
    for attempt in range(2):
        try:
            with OPENER.open(request, timeout=3) as response:
                data = response.read(MAX_RESPONSE + 1)
                if len(data) > MAX_RESPONSE:
                    raise ValueError("Response exceeded the size limit")
                return json.loads(data)
        except HTTPError as error:
            code = error.code
            error.close()
            if code == 404:
                raise ValueError("Requested resource not found") from None
            if code not in (502, 503, 504):
                raise ValueError("API request rejected") from None
        except (URLError, TimeoutError, OSError):
            pass
        if attempt == 0:
            time.sleep(0.1)
    raise ValueError("ON:ALL storage temporarily unavailable")


@mcp.tool()
def list_workspaces() -> WorkspaceList:
    """List workspaces visible to this connection."""
    return WorkspaceList.model_validate(get("/workspaces"))


@mcp.tool()
def get_workspace(workspace_id: UUID) -> WorkspaceSummary:
    """Read the title and status of one owned workspace."""
    return WorkspaceSummary.model_validate(get(f"/workspaces/{workspace_id}"))


@mcp.tool()
def get_eligibility(program_id: Annotated[str, Field(pattern=r"^[a-z0-9-]{1,64}$")]) -> EligibilitySummary:
    """Evaluate a fixture for the connected account's personal context."""
    return EligibilitySummary.model_validate(get(f"/programs/{program_id}/eligibility"))


if __name__ == "__main__":
    mcp.run(transport="stdio")
