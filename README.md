# ON:ALL

[한국어 안내](README.ko.md)

ON:ALL is a local demo for exploring support programs in South Korea across welfare, jobs, entrepreneurship, and housing. It uses synthetic programs and profiles. The demo interface is in Korean.

Run the commands below from the extracted `onall` directory.

## 1. Browser demo and sample HTTP API

Open `wp05-demo/index.html` directly for offline use. To serve the demo on loopback, use Python 3.10 or later.

```sh
python3 onall.py doctor --json
python3 onall.py demo
```

Go to [http://127.0.0.1:8765/](http://127.0.0.1:8765/) and select **퇴사 후 창업 준비** (starting a business after leaving a job). The flow takes you from follow-up questions and answer review to sample matches, decision reasons, and an application workspace.

To enable the read-only sample catalogue API, stop the demo with Ctrl+C and run the following. Run `curl` in a second terminal.

```sh
python3 onall.py demo --catalog-api
curl 'http://127.0.0.1:8765/v1/catalog?category=jobs'
```

## 2. Isolated API, browser, and MCP

This option requires Linux or WSL, Python 3.10 or later, and Docker Engine with Compose. The first build downloads images and dependencies. The CLI creates local credentials for the synthetic accounts.

```sh
python3 onall.py doctor --mode connected --json
python3 onall.py connected init --state ../onall-local-state --json
python3 onall.py connected start --state ../onall-local-state --json
python3 onall.py connected status --state ../onall-local-state --json
```

Open the [connected demo](http://127.0.0.1:8789/#detail/youth-rental). Under **서버 신청 스페이스** (server workspace), enter the code from the local `browser_ticket_file` returned by `init`. Choose **시연 개인 프로필** (demo personal profile), check for **MATCH**, then select **지원 준비하기** (start preparing). The API stores the workspace in the isolated database. Enter the access code directly in the browser and keep it out of chat and MCP configuration.

```sh
curl --fail --silent http://127.0.0.1:8789/ready
```

While the stack is running, configure your MCP client to use stdio with the command and arguments below. Replace both paths with absolute paths on your machine.

```json
{
  "command": "python3",
  "args": ["/absolute/path/onall.py", "connected", "mcp", "--state", "/absolute/path/onall-local-state"]
}
```

Try `get_eligibility` with `{"program_id":"youth-rental"}`, then `list_workspaces` to read the workspace you created. The MCP tools are read-only.

For a standalone sample catalogue MCP without Docker, use a Python 3.12 virtual environment. Install with `python -m pip install -c wp06-connected/constraints-py312.txt -r wp05-demo/requirements-mcp.txt`. In your MCP client, use the virtual environment's Python executable and arguments `["/absolute/path/onall.py", "mcp"]`.

```sh
python3 onall.py connected stop --state ../onall-local-state --json
```

`stop` removes the containers and keeps your synthetic database volume and local credentials. If the state directory already exists, resume with `start`. If the port is busy, choose another port such as `--port 8791` when initializing a new state directory outside the project.

For automation, check the JSON `ok` field and the exit code. The MCP command reserves stdout for the protocol. Run `bash wp06-connected/verify.sh` to reproduce the isolated browser, permissions, and database recovery tests.

## Scope and license

This package is a local demo with a loopback preview and stdio MCP. It uses synthetic data throughout and does not submit applications to agencies. Live data collection, real account authentication, remote MCP, and public server deployment are outside this release.

ON:ALL source is released under the [MIT License](LICENSE). See the [third-party notices](THIRD_PARTY.md) for dependencies installed separately.
