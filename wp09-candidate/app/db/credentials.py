from __future__ import annotations

import os
from pathlib import Path

import psycopg
from psycopg.conninfo import make_conninfo


_RUNTIME_PASSWORD_FILE = (
    "/run/secrets/onall_runtime_db_password"
)

_LOADER_PASSWORD_FILE = (
    "/run/secrets/onall_loader_db_password"
)


def _required_text(
    value: str,
    name: str,
) -> str:
    value = value.strip()

    if not value:
        raise RuntimeError(
            "{} must be non-empty".format(name)
        )

    return value


def _read_secret(
    path: str,
    name: str,
) -> str:
    secret_path = Path(path)

    if not secret_path.is_file():
        raise RuntimeError(
            "{} secret file is missing".format(name)
        )

    return _required_text(
        secret_path.read_text(
            encoding="utf-8"
        ),
        name,
    )


def _database_dsn(
    *,
    user: str,
    password_file: str,
) -> str:
    user = _required_text(
        user,
        "database user",
    )

    password = _read_secret(
        password_file,
        "database password",
    )

    host = _required_text(
        os.environ.get(
            "ONALL_DB_HOST",
            "db",
        ),
        "ONALL_DB_HOST",
    )

    dbname = _required_text(
        os.environ.get(
            "ONALL_DB_NAME",
            "onall",
        ),
        "ONALL_DB_NAME",
    )

    port_text = _required_text(
        os.environ.get(
            "ONALL_DB_PORT",
            "5432",
        ),
        "ONALL_DB_PORT",
    )

    try:
        port = int(port_text)
    except ValueError as exc:
        raise RuntimeError(
            "ONALL_DB_PORT must be an integer"
        ) from exc

    if not 1 <= port <= 65535:
        raise RuntimeError(
            "ONALL_DB_PORT is outside valid range"
        )

    return make_conninfo(
        host=host,
        port=port,
        dbname=dbname,
        user=user,
        password=password,
    )


def runtime_database_dsn() -> str:
    return _database_dsn(
        user=os.environ.get(
            "ONALL_RUNTIME_DB_USER",
            "onall_runtime_login",
        ),
        password_file=os.environ.get(
            "ONALL_RUNTIME_DB_PASSWORD_FILE",
            _RUNTIME_PASSWORD_FILE,
        ),
    )


def connect_runtime_reader(*, row_factory=None):
    return psycopg.connect(
        runtime_database_dsn(),
        connect_timeout=3,
        options="-c statement_timeout=2500 -c lock_timeout=750 -c default_transaction_read_only=on",
        row_factory=row_factory,
    )


def loader_database_dsn() -> str:
    return _database_dsn(
        user=os.environ.get(
            "ONALL_LOADER_DB_USER",
            "onall_loader_login",
        ),
        password_file=os.environ.get(
            "ONALL_LOADER_DB_PASSWORD_FILE",
            _LOADER_PASSWORD_FILE,
        ),
    )


_PROFILE_PASSWORD_FILE = (
    "/run/secrets/onall_profile_db_password"
)


def profile_database_dsn() -> str:
    user = _required_text(
        os.environ.get(
            "ONALL_PROFILE_DB_USER",
            "onall_profile_service_login",
        ),
        "profile database user",
    )

    password = _read_secret(
        os.environ.get(
            "ONALL_PROFILE_DB_PASSWORD_FILE",
            _PROFILE_PASSWORD_FILE,
        ),
        "profile database password",
    )

    host = _required_text(
        os.environ.get(
            "ONALL_PROFILE_DB_HOST",
            "profile_db",
        ),
        "ONALL_PROFILE_DB_HOST",
    )

    dbname = _required_text(
        os.environ.get(
            "ONALL_PROFILE_DB_NAME",
            "onall_profile",
        ),
        "ONALL_PROFILE_DB_NAME",
    )

    port_text = _required_text(
        os.environ.get(
            "ONALL_PROFILE_DB_PORT",
            "5432",
        ),
        "ONALL_PROFILE_DB_PORT",
    )

    try:
        port = int(port_text)
    except ValueError as exc:
        raise RuntimeError(
            "ONALL_PROFILE_DB_PORT must be an integer"
        ) from exc

    if not 1 <= port <= 65535:
        raise RuntimeError(
            "ONALL_PROFILE_DB_PORT is outside valid range"
        )

    return make_conninfo(
        host=host,
        port=port,
        dbname=dbname,
        user=user,
        password=password,
    )

_SECURITY_STATE_PASSWORD_FILE = (
    "/run/secrets/onall_security_state_db_password"
)


def security_state_database_dsn() -> str:
    """Build a DSN for the dedicated Security State database.

    This is a connection-boundary helper only.  P3C-010 does not
    wire a production service/process or mutate docker-compose.
    """

    user = _required_text(
        os.environ.get(
            "ONALL_SECURITY_STATE_DB_USER",
            "onall_security_state_login",
        ),
        "security state database user",
    )

    password = _read_secret(
        os.environ.get(
            "ONALL_SECURITY_STATE_DB_PASSWORD_FILE",
            _SECURITY_STATE_PASSWORD_FILE,
        ),
        "security state database password",
    )

    # No production hostname is invented here.
    # Until deployment wiring is separately accepted, callers must
    # explicitly provide the dedicated private endpoint.
    host = _required_text(
        os.environ.get(
            "ONALL_SECURITY_STATE_DB_HOST",
            "",
        ),
        "ONALL_SECURITY_STATE_DB_HOST",
    )

    dbname = _required_text(
        os.environ.get(
            "ONALL_SECURITY_STATE_DB_NAME",
            "onall_security_state",
        ),
        "ONALL_SECURITY_STATE_DB_NAME",
    )

    port_text = _required_text(
        os.environ.get(
            "ONALL_SECURITY_STATE_DB_PORT",
            "5432",
        ),
        "ONALL_SECURITY_STATE_DB_PORT",
    )

    try:
        port = int(port_text)
    except ValueError as exc:
        raise RuntimeError(
            "ONALL_SECURITY_STATE_DB_PORT must be an integer"
        ) from exc

    if not 1 <= port <= 65535:
        raise RuntimeError(
            "ONALL_SECURITY_STATE_DB_PORT is outside valid range"
        )

    return make_conninfo(
        host=host,
        port=port,
        dbname=dbname,
        user=user,
        password=password,
    )
