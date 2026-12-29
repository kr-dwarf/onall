"""Verify the public CLI, loopback HTTP and standalone MCP entry points."""

import asyncio
import json
import os
import signal
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

ROOT = Path(__file__).resolve().parents[2]
CLI = [sys.executable, str(ROOT / "onall.py")]


def cli_report(*arguments):
    return json.loads(subprocess.check_output([*CLI, *arguments, "--json"], timeout=20))


def check_initialisation():
    assert cli_report("doctor")["ok"]
    assert cli_report("doctor", "--mode", "mcp")["ok"]
    with tempfile.TemporaryDirectory(prefix="onall-ci-") as directory:
        target = Path(directory) / "demo"
        assert cli_report("init", str(target))["ok"]
        assert (target / "wp05-demo" / "index.html").is_file()
        copied = [sys.executable, str(target / "onall.py"), "doctor", "--json"]
        assert json.loads(subprocess.check_output(copied, timeout=20))["ok"]
        copied_cli = copied[:2]
        result = subprocess.run([*copied_cli, "connected"], capture_output=True, text=True, timeout=20)
        assert result.returncode == 1 and not result.stdout
        assert result.stderr.strip() == "이 복사본에는 연결 모드가 없어요. 전체 저장소에서 실행하세요."
        result = subprocess.run([*copied_cli, "connected", "--json"], capture_output=True, text=True, timeout=20)
        assert result.returncode == 1 and not result.stderr
        assert json.loads(result.stdout) == {"schema_version": 1, "ok": False, "error": "connected_not_included"}


def read(url, expected=200):
    try:
        response = urlopen(url, timeout=2)
    except HTTPError as error:
        response = error
    with response:
        assert response.status == expected, (url, response.status, expected)
        return response.read()


@contextmanager
def preview(*options):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    root = f"http://127.0.0.1:{port}"
    with subprocess.Popen([*CLI, "demo", "--port", str(port), *options], cwd=ROOT, start_new_session=True) as process:
        try:
            deadline = time.monotonic() + 10
            while time.monotonic() < deadline and process.poll() is None:
                try:
                    read(root)
                except URLError:
                    time.sleep(0.1)
                else:
                    yield root
                    return
            raise RuntimeError("The ON:ALL preview did not start")
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)


def assert_preparation(body):
    assert body["schema_version"] == 1
    program = body["programs"][0]
    assert program["preparation"] == [item["text"] for item in program["preparation_details"]]
    assert [item["kind"] for item in program["preparation_details"]] == ["rule", "mixed"]


def check_http():
    with preview() as root:
        assert b"ON:ALL" in read(root)
        read(f"{root}/v1/catalog", expected=404)

    with preview("--screen", "studio") as root:
        page = read(root)
        assert b"app.js" in page and page == (ROOT / "wp05-studio/index.html").read_bytes()
        read(f"{root}/app.css")
        read(f"{root}/samples.js", expected=404)

    with preview("--catalog-api") as root:
        body = json.loads(read(f"{root}/v1/catalog?category=jobs"))
        assert body["mode"] == "sample" and body["programs"]
        assert all(program["category"] == "jobs" for program in body["programs"])
        detail = json.loads(read(f"{root}/v1/catalog/youth-rental"))
        assert [program["id"] for program in detail["programs"]] == ["youth-rental"]
        assert_preparation(detail)
        read(f"{root}/v1/catalog?category=unknown", expected=400)
        read(f"{root}/v1/catalog/unknown-program", expected=404)


async def check_mcp():
    server = StdioServerParameters(command=CLI[0], args=[*CLI[1:], "mcp"], cwd=ROOT)
    async with stdio_client(server) as streams:
        async with ClientSession(*streams) as session:
            await session.initialize()
            tools = await session.list_tools()
            assert {tool.name for tool in tools.tools} == {"list_programs", "get_program"}
            result = await session.call_tool("get_program", {"program_id": "youth-rental"})
            assert not result.isError, result
            assert result.structuredContent["programs"][0]["id"] == "youth-rental"
            assert_preparation(result.structuredContent)


if __name__ == "__main__":
    check_initialisation()
    check_http()
    asyncio.run(asyncio.wait_for(check_mcp(), timeout=25))
    print("CLI, sample HTTP, and standalone stdio MCP checks passed.")
