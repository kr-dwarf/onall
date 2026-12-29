<p align="center">
  <img src="docs/images/hero.en.png" width="1200" alt="ON:ALL. Skip the program names. Say what's going on. For someone in Seoul between a job change and opening a café, pre-startup mentoring is a match, youth job training needs more info, and small-business advice is not a match.">
</p>

<p align="center">
  <a href="https://github.com/kr-dwarf/onall/actions/workflows/ci.yml"><img src="https://github.com/kr-dwarf/onall/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-146a53" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/python-3.10%2B-146a53" alt="Python 3.10 or later">
</p>

<p align="center">
  <a href="README.ko.md">한국어</a> · <b>English</b><br>
  <a href="#try-it">Try it</a> · <a href="#swap-the-screen">Swap the screen</a> · <a href="#why-it-works-this-way">Why it works this way</a> · <a href="#architecture">Architecture</a> · <a href="CONTRIBUTING.md">Contributing</a>
</p>

**ON:ALL** is a local demo for finding support programs in South Korea. Describe your situation in one sentence, and it looks across welfare, jobs, startups and housing, then shows whether each condition fits and why.

> [!NOTE]
> All 12 programs and every profile in the demo are **synthetic examples**. Check real eligibility and deadlines on each agency's official site. The default interface is in Korean, and the [swap-in screen](#swap-the-screen) also works in English.

## At a glance

<p align="center">
  <img src="docs/images/1-talk.en.gif" width="380" alt="Typing a situation as a sentence, then confirming region, age group, job status and business registration one at a time before seeing results">
  <img src="docs/images/2-results.en.png" width="380" alt="Six results split into one match, three that need more information and two that do not match">
  <img src="docs/images/3-detail.en.png" width="380" alt="The reasons behind a pre-startup mentoring result: region matches, age is unrestricted, business registration matches">
  <img src="docs/images/4-space.en.png" width="380" alt="An application workspace with the next step and a preparation checklist">
</p>

<details>
<summary><b>What the Korean labels mean</b></summary>

<br>

| On screen | Meaning |
| --- | --- |
| 조건 일치 | Match |
| 추가 확인 | Needs more information |
| 조건 미충족 | Does not match |
| 판단 근거 | Reasons for the result |
| 잘 모르겠어요 | I'm not sure |
| 지원 준비하기 | Start preparing |
| 신청 스페이스 | Application workspace |

</details>

## Try it

There are no packages to install, no API keys, and no internet connection needed once you have the code. You need Python 3.10 or later.

```sh
git clone https://github.com/kr-dwarf/onall.git
cd onall
python3 onall.py demo
```

Use the full checkout for connected mode. A copy created with `onall.py init` contains only the standalone demo.

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/) in your browser. Without Python, open the file `wp05-demo/index.html` directly.

Select **퇴사 후 창업 준비** (starting a business after leaving a job), or paste the sentence below. Answer **잘 모르겠어요** (I'm not sure) to the age question to see all three kinds of results at once.

```text
서울에서 이직과 카페 창업을 함께 고민하고 있어요
```

It says: "I'm in Seoul, thinking about both changing jobs and opening a café."

## Swap the screen

The screen can be replaced while the programs and rules stay the same. A second screen comes with the repository, in Korean and English. It was made with Google AI Studio on top of this repository's catalogue and rules.

| To | Do this |
| --- | --- |
| Open it with nothing installed | Double-click `wp05-studio/index.html`. |
| Serve it with the demo server | `python3 onall.py demo --screen studio` |
| Go back to the default screen | `python3 onall.py demo` |

It adds a rule tree with six publication checks, a profile simulator, side-by-side comparison, and privacy controls. The programs are the same 12 synthetic examples, and CI compares 51,840 combinations of answers to confirm that both screens decide the same way.

<table>
  <tr>
    <td width="50%"><b>1. Describe your situation</b><br><img src="docs/images/studio/1-intake.en.png" alt="The screen reads Seoul from the sentence as a hint and asks whether it is right"></td>
    <td width="50%"><b>2. Results</b><br><img src="docs/images/studio/2-results.en.png" alt="Twelve programs after the answers: four match, five need more information and three do not match"></td>
  </tr>
  <tr>
    <td width="50%"><b>3. Reasons</b><br><img src="docs/images/studio/3-detail.en.png" alt="The rule tree for youth public rental housing, with all six publication checks passing"></td>
    <td width="50%"><b>4. Application workspace</b><br><img src="docs/images/studio/4-workspace.en.png" alt="Four progress steps and a checklist with one of two items done"></td>
  </tr>
  <tr>
    <td width="50%"><b>5. Profile simulator</b><br><img src="docs/images/studio/5-profiles.en.png" alt="Moving income and assets above the threshold turns three matches into no match"></td>
    <td width="50%"><b>6. Comparison</b><br><img src="docs/images/studio/6-compare.en.png" alt="Three housing programs side by side with an overlap caution"></td>
  </tr>
  <tr>
    <td width="50%"><b>7. Personal AI · MCP/API</b><br><img src="docs/images/studio/7-ai-mcp.en.png" alt="An MCP tool run marked as an example response, not a live server connection"></td>
    <td width="50%"><b>8. Provenance and privacy</b><br><img src="docs/images/studio/8-trust.en.png" alt="Consent switches, the list of saved records and the erase button"></td>
  </tr>
</table>

The **Personal AI · MCP/API** section shows example responses made in the browser. It doesn't connect to a server.

The two screens keep separate records in the browser. Connected mode always uses the default screen. To edit this screen or build your own, see the [screen guide](wp05-studio/README.md#english).

## Why it works this way

Korea already has official portals such as Bokjiro, Work24, K-Startup and MyHome. But people rarely know the name of the program they need. **They know their own situation.** ON:ALL is an experiment that starts there and looks across all four areas at once.

One person without a computer science background designed and built ON:ALL, working with AI. The profile and eligibility design was settled by answering 300 design questions one by one. These are the principles from that work that you can check in this demo.

- **It says so when it doesn't know.** If the answer a condition depends on is missing, the result is never passed off as a match. It stays at `추가 확인 필요` (needs more information). With support programs, a hasty "you qualify" was treated as the mistake to avoid most.
- **It asks only what it needs.** It asks about business registration only if you mention starting a business. It confirms what it read in your sentence and doesn't ask again.
- **Every result comes with reasons.** Region, age group, job status and business registration are each compared and shown separately.
- **It doesn't act on its own.** Even on a match, a workspace is created only when you press **지원 준비하기** (start preparing). The MCP tools for AI clients can only read.
- **It doesn't replace the official sites.** A result is not a selection or a payment, and the last check always leads to the agency's site.
- **It is tested for failures too.** The [connected check](wp06-connected/verify.py) sends the same request twice, takes the database down and brings it back, then confirms that no record was duplicated or lost.

No AI model makes the decisions in this demo. Fixed rules do the comparing, so the same answers give the same result. What you type in the offline demo stays in your browser.

## Three ways to run it

| Mode | You need | Decision and storage |
| --- | --- | --- |
| **Offline demo** | A browser | Decides in the browser and saves in the browser. |
| **Sample API and MCP** | Python | Serves the synthetic catalogue, read-only. No accounts or database. |
| **Connected demo** | Linux or WSL, Docker | Decides on the server and saves in an isolated PostgreSQL. |

The offline demo is enough for a first look. Open the others when you need them.

<details>
<summary><b>Run the sample API and MCP</b></summary>

<br>

Stop the demo with Ctrl+C and start it again with the catalogue API on. Run `curl` in a second terminal.

```sh
python3 onall.py demo --catalog-api
curl 'http://127.0.0.1:8765/v1/catalog?category=jobs'
```

For the sample catalogue MCP without Docker, set up a Python 3.12 virtual environment.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -c wp06-connected/constraints-py312.txt -r wp05-demo/requirements-mcp.txt
```

In your MCP client, use the virtual environment's Python executable and the arguments `["/absolute/path/onall.py", "mcp"]`. The two tools are `list_programs` and `get_program`.

</details>

<details>
<summary><b>Run the connected demo (Docker)</b></summary>

<br>

You need Linux or WSL, Python 3.10 or later, and Docker Engine with Compose. The first run downloads images and dependencies.

```sh
python3 onall.py doctor --mode connected --json
python3 onall.py connected init --state ../onall-local-state --json
python3 onall.py connected start --state ../onall-local-state --json
python3 onall.py connected status --state ../onall-local-state --json
```

1. Open the [connected demo](http://127.0.0.1:8789/#detail/youth-rental) and scroll to **서버 신청 스페이스** (server workspace).
2. Enter the access code from the `browser_ticket_file` that `init` reported. Type it only in the browser and keep it out of chat and MCP configuration.
3. Choose **시연 개인 프로필** (demo personal profile), check for **MATCH**, then press **지원 준비하기** (start preparing).

Check the state with `curl --fail --silent http://127.0.0.1:8789/ready`, and stop it when you are done.

```sh
python3 onall.py connected stop --state ../onall-local-state --json
```

State made with an earlier connected schema can still be checked and stopped. For `state_schema_outdated`, run `init` in a new state directory. The previous volume is retained.

`stop` keeps the synthetic database and the access codes, so next time you can go straight to `start`. If the port is busy, run `init` with a new state directory outside the project and another port, such as `--port 8791`.

</details>

<details>
<summary><b>Connect it to an MCP client</b></summary>

<br>

While the connected demo is running, register this as a stdio server. Replace both paths with absolute paths on your machine.

```json
{
  "command": "python3",
  "args": ["/absolute/path/onall.py", "connected", "mcp", "--state", "/absolute/path/onall-local-state"]
}
```

Try `get_eligibility` with `{"program_id":"youth-rental"}`, then `list_workspaces` to read the workspace you created in the browser. Along with `get_workspace`, all three tools are read-only.

</details>

<details>
<summary><b>Automation and tests</b></summary>

<br>

For automation, check the JSON `ok` field and the exit code. The MCP command keeps stdout for protocol messages only. Run this to repeat the browser, permission and database recovery tests.

```sh
bash wp06-connected/verify.sh
```

</details>

Income/asset bands and home ownership in the demo are synthetic comparisons. Preparation items say what was compared and what you still need to check against the official program. The sample API and MCP keep the version-1 string list `preparation` and add `preparation_details` for the item type and related facts.

## Architecture

Three paths share one synthetic catalogue. They differ in where the decision is made and where it is stored.

```mermaid
flowchart TD
    C["Synthetic catalogue<br/>12 programs"]
    C --> O["Offline demo<br/>decides in the browser"]
    C --> S["Sample API · MCP<br/>read-only"]
    C --> A["Connected API<br/>decides on the server"]
    O --> L[("Browser storage")]
    A --> D[("Isolated PostgreSQL")]
    B["Connected screen"] --> A
    M["Connected MCP<br/>read-only"] --> A
```

<details>
<summary><b>From a sentence to a workspace</b></summary>

<br>

1. **Ask and compare.** [`intake.js`](wp05-demo/intake.js) asks for what is missing, and [`app.js`](wp05-demo/app.js) shows the results, the reasons and the official portal link. The programs live in [`samples.js`](wp05-demo/samples.js), and [`catalog.py`](wp05-demo/catalog.py) reads the same catalogue for Python. Both modes use its rules. If a program has no recorded rules, the result is UNKNOWN unless the catalogue explicitly marks it unrestricted.
2. **Choose a profile in connected mode.** [`connected.js`](wp06-connected/connected.js) calls [`api.py`](wp06-connected/api.py), which takes the account from the session opened with the access code. [`domain.py`](wp06-connected/domain.py) loads that account's personal or business profile and passes it to the rule tree. Missing facts can produce `UNKNOWN`.
3. **Create only on request.** Opening a result or running an assessment stores nothing. When you press **지원 준비하기** (start preparing), the connected API assesses again, creates the workspace only if all six publication evidence checks pass. Missing or conflicting evidence blocks the write. The same account, program and profile reuse the existing one. Offline workspaces are stored separately in the browser.
4. **MCP only reads.** The connected [MCP server](wp06-connected/mcp_connected.py) uses its own credential to call read routes limited to the account. Changes can be made only in the browser.

</details>

<details>
<summary><b>Folder guide</b></summary>

<br>

| Path | What it does |
| --- | --- |
| [`onall.py`](onall.py), [`connected_cli.py`](connected_cli.py) | Commands for diagnostics, starting the demo and managing connected mode |
| [`wp05-demo/`](wp05-demo/) | Screens, follow-up questions, offline workspace, sample API and MCP |
| [`wp05-studio/`](wp05-studio/) | Swap-in screen: built files and the React source |
| [`wp06-connected/`](wp06-connected/) | Connected screen, FastAPI, database schema, MCP, Compose and recovery tests |
| [`wp09-candidate/app/`](wp09-candidate/app/) | Profile, eligibility, evidence, security and workspace modules. Connected mode imports the ones it needs. |
| [`wp09-candidate/implementation/phase3/p3c/`](wp09-candidate/implementation/phase3/p3c/) | Profile schemas used to build the isolated database |
| [`.github/`](.github/) | Basic checks and CI |

</details>

<details>
<summary><b>Isolation and recovery</b></summary>

<br>

- Connected mode runs on an internal network and opens only the screen, on `127.0.0.1`. PostgreSQL has no host port.
- The database and the browser and MCP credentials stay outside the source folder.
- `/live` checks that the API is up, and `/ready` also checks the database. During a database outage `/ready` returns 503.
- Browser sessions live in API memory, so you may need to enter the access code again after an API restart. Saved workspaces remain. The tab shows a reconnect message after a previous sign-in. The intake screen also shows the supported input topics and warns that refreshing clears answers. See the [reused module inventory](wp09-candidate/README.md).
- The connected MCP runs as a local subprocess and opens no public port.

</details>

## What works and what doesn't

| Works today | Not in this release |
| --- | --- |
| Exploring 12 synthetic programs in four areas | Collecting real announcements |
| Follow-up questions, condition checks and reasons | Real sign-in and identity checks |
| Preparation checklist and progress history | Submitting applications to agencies |
| A local API and read-only MCP | Remote MCP and a public server |

Free text understands only the region, age, job, business and housing phrases used in the demo. Refreshing the page clears your answers, while workspace records stay in the browser.

## Contributing

Bug reports and ideas are welcome in Korean or English. The [contributing guide](CONTRIBUTING.md) covers how to reproduce issues and run the checks. Please report security problems through the private route in [SECURITY.md](SECURITY.md).

ON:ALL is released under the [MIT License](LICENSE). The [third-party notices](THIRD_PARTY.md) cover dependencies installed separately and the packages bundled into the swap-in screen.
