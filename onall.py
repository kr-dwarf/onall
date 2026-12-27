#!/usr/bin/env python3
"""An entry point for first-time ON:ALL setup and diagnostics."""

import argparse
import importlib.metadata
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEMO = ROOT / "wp05-demo"
DEMO_FILES = (
    "index.html", "styles.css", "favicon.png", "samples.js", "app.js", "intake.js",
    "workspace.js", "serve.py", "catalog.py", "mcp_catalog.py", "requirements-mcp.txt", "README.md",
)


def check(identifier, passed, hint=""):
    return {"id": identifier, "ok": passed, "hint": "" if passed else hint}


def doctor(mode):
    checks = [check("python", sys.version_info >= (3, 10), "Python 3.10 이상으로 이 명령을 실행하세요.")]
    checks += [check("demo_files", all((DEMO / file).is_file() for file in DEMO_FILES),
                     "wp05-demo 폴더의 배포 파일을 확인하세요.")]
    if mode == "mcp":
        try:
            sdk_ready = importlib.metadata.version("mcp") == "1.30.0"
        except importlib.metadata.PackageNotFoundError:
            sdk_ready = False
        checks.append(check("mcp_sdk", sdk_ready, "가상환경에 wp05-demo/requirements-mcp.txt를 설치하세요."))
    if mode in ("server", "connected"):
        files = (
            ("wp06-connected/compose.yaml", "wp06-connected/compose.preview.yaml", "wp09-candidate/app/workspace.py")
            if mode == "connected" else ("wp06-deploy/prepare.sh", "wp09-deploy/prepare.sh", "wp09-deploy/compose.security.yaml")
        )
        checks.extend([
            check("server_files", all((ROOT / file).is_file() for file in files), "서버 구성 파일을 함께 받으세요."),
            check("bash", shutil.which("bash") is not None, "Bash가 있는 Linux 또는 WSL에서 실행하세요."),
        ])
        if mode == "server":
            checks.append(check("git", shutil.which("git") is not None, "Git을 설치하세요."))
        docker_ready = False
        if shutil.which("docker"):
            try:
                docker_ready = subprocess.run(
                    ["docker", "compose", "version"], capture_output=True, timeout=5, check=False,
                ).returncode == 0
            except (OSError, subprocess.TimeoutExpired):
                pass
        checks.append(check("docker_compose", docker_ready, "Docker Compose를 설치하고 사용 권한을 확인하세요."))
        if mode == "connected" and docker_ready:
            try:
                engine = subprocess.run(["docker", "info", "--format", "{{.ServerVersion}}"],
                                        capture_output=True, timeout=5, check=False)
                available = engine.returncode == 0
            except (OSError, subprocess.TimeoutExpired):
                available = False
            checks.append(check("docker_engine", available, "Docker Engine을 시작하고 접근 권한을 확인하세요."))
    return {"schema_version": 1, "mode": mode, "ok": all(item["ok"] for item in checks), "checks": checks}


def init_demo(target):
    destination = target.expanduser().absolute()
    if destination.exists() or destination.is_symlink():
        raise FileExistsError("대상 경로가 이미 있어요. 새 디렉터리를 지정하세요.")
    if not all((DEMO / file).is_file() for file in DEMO_FILES):
        raise FileNotFoundError("배포용 샘플 파일이 일부 누락됐어요.")
    # Build in a private temporary directory and publish only after all copies succeed.
    with tempfile.TemporaryDirectory(prefix=".onall-", dir=destination.parent) as staging:
        package = Path(staging) / "package"
        assets = package / DEMO.name
        assets.mkdir(parents=True)
        shutil.copyfile(__file__, package / "onall.py")
        for file in DEMO_FILES:
            shutil.copyfile(DEMO / file, assets / file)
        destination.mkdir()
        try:
            package.replace(destination)
        except OSError:
            destination.rmdir()
            raise
    return destination


def prepare_server(target, source):
    destination = target.expanduser().absolute()
    if destination.exists() or destination.is_symlink():
        raise FileExistsError("대상 경로가 이미 있어요. 새 디렉터리를 지정하세요.")
    scripts = ROOT / "wp09-deploy" / "prepare.sh"
    if not scripts.is_file() or not (source / ".git").exists():
        raise FileNotFoundError("WP-09 배포 스크립트와 후보 Git 저장소가 필요해요.")
    with tempfile.TemporaryDirectory(prefix=".onall-server-", dir=destination.parent) as staging:
        prepared = Path(staging) / "deployment"
        result = subprocess.run(
            ["bash", str(scripts), str(source), str(prepared)],
            capture_output=True, timeout=60, check=False,
        )
        if result.returncode:
            raise OSError("WP-09 배포 파일 생성에 실패했어요. 후보 저장소 기준 커밋과 준비 도구를 확인하세요.")
        destination.mkdir(mode=0o700)
        try:
            prepared.replace(destination)
        except OSError:
            destination.rmdir()
            raise
    return destination


def port_number(value):
    number = int(value)
    if not 1 <= number <= 65535:
        raise argparse.ArgumentTypeError("Port must be between 1 and 65535.")
    return number


def main():
    if sys.argv[1:2] == ["connected"]:
        from connected_cli import main as connected_main
        return connected_main(sys.argv[2:])
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    diagnostics = commands.add_parser("doctor", help="Check local setup without changing it.")
    diagnostics.add_argument("--mode", choices=("demo", "mcp", "connected", "server"), default="demo")
    diagnostics.add_argument("--json", action="store_true", help="Print JSON for automation.")
    setup = commands.add_parser("init", help="Prepare a fresh directory containing only demo files.")
    setup.add_argument("target", type=Path)
    setup.add_argument("--json", action="store_true")
    server_setup = commands.add_parser("prepare-server", help="Prepare a new WP-09 configuration directory.")
    server_setup.add_argument("target", type=Path)
    server_setup.add_argument("--source", type=Path, default=ROOT / "wp09-candidate")
    server_setup.add_argument("--json", action="store_true")
    preview = commands.add_parser("demo", help="Run the demo on loopback.")
    preview.add_argument("--port", type=port_number, default=8765)
    preview.add_argument("--catalog-api", action="store_true")
    commands.add_parser("mcp", help="Run the optional sample catalogue over MCP stdio.")
    commands.add_parser("connected", help="Set up the isolated API, browser and MCP stack.")
    args = parser.parse_args()
    if args.command == "doctor":
        report = doctor(args.mode)
        if args.json:
            print(json.dumps(report, ensure_ascii=False))
        else:
            for item in report["checks"]:
                outcome = "OK" if item["ok"] else item["hint"]
                print(f"{item['id']}: {outcome}")
        return 0 if report["ok"] else 1
    if args.command in ("init", "prepare-server"):
        try:
            if args.command == "init":
                target = init_demo(args.target)
            else:
                target = prepare_server(args.target, args.source.expanduser().absolute())
        except (OSError, subprocess.TimeoutExpired) as error:
            if args.json:
                print(json.dumps({"schema_version": 1, "ok": False, "error": type(error).__name__}))
            else:
                print(error, file=sys.stderr)
            return 1
        if args.json:
            print(json.dumps({"schema_version": 1, "ok": True, "path": str(target)}, ensure_ascii=False))
        elif args.command == "prepare-server":
            print(target / "README.md")
        else:
            print(target / "wp05-demo" / "index.html")
        return 0
    script = "mcp_catalog.py" if args.command == "mcp" else "serve.py"
    if args.command == "mcp":
        if not doctor("mcp")["ok"]:
            print("python3 onall.py doctor --mode mcp", file=sys.stderr)
            return 1
        options = []
    else:
        options = ["--port", str(args.port)]
        if args.catalog_api:
            options.append("--catalog-api")
    return subprocess.call([sys.executable, str(DEMO / script), *options])


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        raise SystemExit(130) from None
