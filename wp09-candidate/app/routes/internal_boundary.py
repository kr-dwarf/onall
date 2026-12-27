"""Admission controls for the private eligibility API."""

import json
import logging
from math import isfinite
from pathlib import Path as FilePath
from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, HTTPException, Path, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer


logger = logging.getLogger(__name__)
token_file = FilePath("/run/secrets/onall_internal_api_token")
bearer = HTTPBearer(auto_error=False)
MAX_BODY_BYTES = 16 * 1024
MAX_CONTEXT_DEPTH = 4
MAX_CONTEXT_NODES = 128
MAX_CONTAINER_ENTRIES = 32
MAX_TEXT_BYTES = 1024

ProgramId = Annotated[str, Path(min_length=1, max_length=160)]


def load_internal_token() -> str:
    try:
        expected = token_file.read_text(encoding="ascii").strip()
    except (OSError, UnicodeError):
        expected = ""
    if len(expected) != 64 or any(char not in "0123456789abcdef" for char in expected):
        logger.warning("Internal API authentication secret is unavailable")
        raise HTTPException(status_code=503, detail={"error": "internal_api_unavailable"})
    return expected


def require_internal_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    expected = load_internal_token()
    provided = credentials.credentials if credentials else ""
    if not provided.isascii() or not compare_digest(provided, expected):
        raise HTTPException(
            status_code=401, detail={"error": "authentication_required"},
            headers={"WWW-Authenticate": "Bearer"},
        )


def _unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("duplicate JSON key")
    return result


def _validate_context(context):
    pending = [(context, 0)]
    visited = 0
    while pending:
        value, depth = pending.pop()
        visited += 1
        if depth > MAX_CONTEXT_DEPTH or visited > MAX_CONTEXT_NODES:
            raise ValueError("context is too complex")
        if isinstance(value, (list, dict)):
            if len(value) > MAX_CONTAINER_ENTRIES:
                raise ValueError("context collection is too large")
            values = (*value.keys(), *value.values()) if isinstance(value, dict) else value
            pending.extend((item, depth + 1) for item in values)
        elif isinstance(value, str) and len(value.encode("utf-8")) > MAX_TEXT_BYTES:
            raise ValueError("context text is too large")
        elif isinstance(value, float) and not isfinite(value):
            raise ValueError("nonfinite JSON number")


async def read_context(request: Request) -> dict:
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY_BYTES:
            raise HTTPException(status_code=413, detail={"error": "request_too_large"})
        body.extend(chunk)
    if not body:
        return {}
    content_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if content_type != "application/json" and not (
        content_type.startswith("application/") and content_type.endswith("+json")
    ):
        raise HTTPException(status_code=415, detail={"error": "json_required"})
    try:
        context = json.loads(body.decode("utf-8"), object_pairs_hook=_unique_object)
        if context is None:
            return {}
        if not isinstance(context, dict):
            raise ValueError("context must be an object")
        _validate_context(context)
    except (ValueError, RecursionError):
        raise HTTPException(status_code=422, detail={"error": "invalid_context"}) from None
    return context


Context = Annotated[dict, Depends(read_context)]
