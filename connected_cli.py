"""Local opt-in CLI for the isolated ON:ALL API and MCP stack."""

import argparse
import json
import os
import re
import secrets
import subprocess
import sys
from pathlib import Path
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener

DIRECTORY = Path(__file__).resolve().parent / "wp06-connected"
STATE_SCHEMA = 2
SECRET_NAMES = ("bootstrap_password", "connected_db_password", "browser_a", "browser_b", "mcp_a", "mcp_b")
HTTP_CLIENT = build_opener(ProxyHandler({}))


def initialize(state, port):
    config = {"project": f"onall-local-{secrets.token_hex(6)}", "port": port, "schema": STATE_SCHEMA}
    state.mkdir(mode=0o700)
    credentials = state / "secrets"
    credentials.mkdir(mode=0o700)
    for name in SECRET_NAMES:
        target = credentials / name
        with target.open("x", encoding="ascii") as handle:
            handle.write(secrets.token_hex(32) + "\n")
        target.chmod(0o444)
    with (state / "config.json").open("x", encoding="utf-8") as handle:
        json.dump(config, handle)
    return config


def load_state(state):
    try:
        config = json.loads((state / "config.json").read_text(encoding="utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError("invalid_state") from error
    if not isinstance(config, dict):
        raise ValueError("invalid_state")
    project = config.get("project")
    port = config.get("port")
    if not isinstance(project, str) or not re.fullmatch(r"onall-local-[0-9a-f]{12}", project):
        raise ValueError("invalid_state")
    if type(port) is not int or not 1024 <= port <= 65535:
        raise ValueError("invalid_state")
    if not all((state / "secrets" / name).is_file() for name in SECRET_NAMES):
        raise ValueError("missing_local_credentials")
    return config


def compose_command(config, arguments):
    return ["docker", "compose", "--project-name", config["project"], "-f", str(DIRECTORY / "compose.yaml"),
            "-f", str(DIRECTORY / "compose.preview.yaml"), *arguments]


def compose_env(state, config):
    return {**os.environ, "ONALL_CONNECTED_SECRETS": str(state / "secrets"),
            "ONALL_CONNECTED_PORT": str(config["port"])}


def compose(state, config, arguments, quiet=False):
    return subprocess.run(compose_command(config, arguments), env=compose_env(state, config),
                          stdout=sys.stderr if quiet else None, check=False).returncode


def readiness(state, config):
    try:
        project = subprocess.run(compose_command(config, ["ps", "--status", "running", "-q", "product"]),
                                 env=compose_env(state, config), capture_output=True, text=True, timeout=5, check=False)
        if project.returncode or not project.stdout.strip():
            return False
        with HTTP_CLIENT.open(f"http://127.0.0.1:{config['port']}/ready", timeout=3) as response:
            return json.load(response).get("status") == "ok"
    except (URLError, TimeoutError, OSError, ValueError, subprocess.TimeoutExpired):
        return False


def report(data, as_json):
    if as_json:
        print(json.dumps(data, ensure_ascii=False))
    elif data["ok"]:
        for name, value in data.items():
            if name not in {"schema_version", "ok"}:
                print(f"{name}: {value}")
    else:
        print(data["error"], file=sys.stderr)
    return 0 if data["ok"] else 1


def main(arguments):
    parser = argparse.ArgumentParser(prog="onall.py connected", description=__doc__)
    parser.add_argument("action", choices=("init", "start", "status", "stop", "mcp"))
    parser.add_argument("--state", type=Path, required=True, help="Local state directory outside the release files")
    parser.add_argument("--port", type=int, default=8789, help="Loopback port used by init")
    parser.add_argument("--json", action="store_true", help="Structured output for init/start/status/stop")
    args = parser.parse_args(arguments)
    result = {"schema_version": 1, "ok": False}
    state = args.state.expanduser().resolve()
    try:
        if state.is_relative_to(DIRECTORY.parent):
            raise ValueError("state_must_be_outside_project")
        if args.action == "init":
            if not 1024 <= args.port <= 65535:
                raise ValueError("invalid_port")
            config = initialize(state, args.port)
        else:
            config = load_state(state)
        if args.action == "mcp":
            return compose(state, config, ["run", "--rm", "--no-deps", "-T", "mcp"])
        if args.action == "start":
            if type(config.get("schema")) is not int or config["schema"] != STATE_SCHEMA:
                print("기존 연결 상태 형식이 달라요. 새 폴더에서 connected init을 실행하세요.", file=sys.stderr)
                result["error"] = "state_schema_outdated"
                return report(result, True) if args.json else 1
            if compose(state, config, ["up", "-d", "--build", "--wait", "--wait-timeout", "90"], args.json):
                raise ValueError("start_failed")
        if args.action == "stop":
            if compose(state, config, ["down"], args.json):
                raise ValueError("stop_failed")
        if args.action in {"start", "status"} and not readiness(state, config):
            raise ValueError("not_ready")
        result.update(ok=True, mode="isolated", state=str(state))
        if args.action != "stop":
            result["url"] = f"http://127.0.0.1:{config['port']}/"
        if args.action == "init":
            result["browser_ticket_file"] = str(state / "secrets" / "browser_a")
    except FileExistsError:
        result["error"] = "state_already_exists"
    except FileNotFoundError:
        result["error"] = "missing_state_or_docker"
    except PermissionError:
        result["error"] = "permission_denied"
    except ValueError as error:
        result["error"] = str(error)
    except OSError:
        result["error"] = "local_setup_failed"
    if args.action == "mcp":
        return report(result, False)
    return report(result, args.json)
