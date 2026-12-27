# ON:ALL

[한국어 안내](README.ko.md)

ON:ALL is a local demo for exploring support programs in South Korea across welfare, jobs, entrepreneurship, and housing. It uses synthetic programs and profiles. The demo interface is in Korean.

[Quick start](#1-browser-demo-and-sample-http-api) · [Architecture](#architecture) · [Contributing](CONTRIBUTING.md)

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

## Architecture

ON:ALL shares one synthetic catalogue across three entry points. The mode you choose determines where eligibility is evaluated and where an application workspace is stored.

| Mode | Entry point | Decision and persistence |
| --- | --- | --- |
| Offline browser | Open `wp05-demo/index.html` or run `python3 onall.py demo` | Browser JavaScript evaluates the sample answers. The application workspace is stored in browser local storage for that origin and demo profile. |
| Sample interfaces | Add `--catalog-api` to the demo command or run `python3 onall.py mcp` in the SDK environment | HTTP and stdio expose the same read-only catalogue. They do not need accounts or a database. |
| Connected demo | Run `python3 onall.py connected start`, then use the browser or the connected stdio MCP | The API loads the signed-in demo account's profile, evaluates eligibility on the server, and stores workspace state in isolated PostgreSQL. MCP reads the connected account's summaries. |

```mermaid
flowchart LR
    CLI["onall.py / connected_cli.py"]
    Catalogue["Synthetic catalogue · samples.js"]
    Offline["Offline browser · intake and decision"]
    Local["Browser local storage"]
    ReadOnly["Sample HTTP and stdio MCP"]
    Browser["Connected browser · connected.js"]
    API["Connected API · api.py"]
    Domain["Profile + Rule Tree + Publication Gate + Workspace"]
    DB[("Isolated PostgreSQL")]
    MCP["Connected stdio MCP"]

    CLI --> Offline
    CLI --> ReadOnly
    CLI --> API
    CLI --> MCP
    Catalogue --> Offline --> Local
    Catalogue --> ReadOnly
    Catalogue --> Domain
    Browser -->|same-origin session| API --> Domain --> DB
    MCP -->|separate read-only credential| API
```

### From catalogue to application workspace

1. **Explore and assess.** [`samples.js`](wp05-demo/samples.js) holds synthetic programmes and links to official portals. The offline [`intake.js`](wp05-demo/intake.js) asks follow-up questions and [`app.js`](wp05-demo/app.js) renders results, decision reasons, and the portal link. Python [`catalog.py`](wp05-demo/catalog.py) reads the same fixture for the sample interfaces and connected domain adapter. Programme rules and dates are for demonstration. Check the linked agency portal for current requirements.
2. **Select the connected profile.** [`connected.js`](wp06-connected/connected.js) sends same-origin requests to [`api.py`](wp06-connected/api.py). The API resolves the local browser ticket into a session and takes the account from that session. [`domain.py`](wp06-connected/domain.py) loads that account's personal or business profile through the existing repository, then runs the Rule Tree with synthetic facts. Missing required facts can produce `UNKNOWN`.
3. **Create on explicit intent.** Opening a result or running an assessment leaves workspace storage untouched. The user selects **지원 준비하기** on a MATCH detail. In connected mode the API reassesses eligibility, checks the Publication Gate, and resolves the create request by account, programme, profile, and idempotency key. Repeating the request returns the same workspace when the inputs agree. Checklist and status events are folded into the current state when the workspace reopens. The offline workspace provides a local equivalent and has its own storage.
4. **Read through MCP.** The sample MCP offers `list_programs` and `get_program`. The connected [MCP sidecar](wp06-connected/mcp_connected.py) exposes `get_eligibility`, `list_workspaces`, and `get_workspace` over local stdio. The sidecar calls dedicated account-scoped read routes using a separate credential. Browser sessions authorize workspace changes.

### Repository map

| Path | Responsibility |
| --- | --- |
| [`onall.py`](onall.py), [`connected_cli.py`](connected_cli.py) | Human and automation entry points. Diagnostics, demo launch, and isolated state and Compose lifecycle. |
| [`wp05-demo/`](wp05-demo/) | Static UI, intake, offline workspace, fixtures, and lightweight sample HTTP/MCP adapters. |
| [`wp06-connected/`](wp06-connected/) | Connected browser adapter, FastAPI service, synthetic profile and Workspace schema, stdio MCP sidecar, Compose, and recovery verifier. |
| [`wp09-candidate/app/`](wp09-candidate/app/) | Reused profile, eligibility, evidence, security, and Workspace domain modules. The connected adapter imports the modules it exercises. |
| [`wp09-candidate/implementation/phase3/p3c/`](wp09-candidate/implementation/phase3/p3c/) | Reused personal and business profile schemas loaded by the isolated database bootstrap. |
| [`.github/`](.github/) | Smoke checks for the public entry points and a read-only CI workflow. |

### Runtime boundary and recovery

The connected Compose network is private by default. The CLI adds a preview binding on `127.0.0.1`; PostgreSQL has no host port. The database and browser/MCP credentials live outside the source checkout. `/live` checks the API process, while `/ready` also checks database access and returns HTTP 503 during a database outage. Sessions live in API memory and may require signing in again after an API restart. The volume preserves synthetic workspaces across `connected stop` and `start`. The connected MCP client launches a local subprocess and does not listen on a public port.

See [Contributing](CONTRIBUTING.md) for reproducible checks and [Security](SECURITY.md) for private reporting.

## Scope and license

This package is a local demo with a loopback preview and stdio MCP. It uses synthetic data throughout and does not submit applications to agencies. Live data collection, real account authentication, remote MCP, and public server deployment are outside this release.

ON:ALL source is released under the [MIT License](LICENSE). See the [third-party notices](THIRD_PARTY.md) for dependencies installed separately.
