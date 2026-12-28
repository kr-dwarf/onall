"""Isolated API, browser and MCP checks. Never point this at a shared service."""

import asyncio
import json
from pathlib import Path
from uuid import uuid4

import httpx
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from playwright.async_api import async_playwright, expect

ORIGIN = "http://127.0.0.1:8000"
BASE = "/v1/connected"
SIGNALS = Path("/signals")
SECRETS = Path("/run/secrets")


def secret(name):
    return (SECRETS / name).read_text(encoding="ascii").strip()


async def wait_signal(name):
    for _ in range(200):
        if (SIGNALS / name).exists():
            return
        await asyncio.sleep(0.25)
    raise TimeoutError(f"Missing test signal: {name}")


async def sign_in(client, actor):
    reply = await client.post(f"{BASE}/session", headers={"Origin": ORIGIN}, json={"ticket": secret(f"browser_{actor}")})
    assert reply.status_code == 200
    assert all(value in reply.headers["set-cookie"].lower() for value in ("httponly", "secure", "samesite=strict"))
    return {"Cookie": f"onall_isolated_session={reply.cookies['onall_isolated_session']}", "Origin": ORIGIN}


async def assert_code(client, method, path, expected, *, headers=None, json=None):
    reply = await client.request(method, path, headers=headers, json=json)
    assert reply.status_code == expected, (method, path, expected, reply.status_code, reply.text[:300])
    return reply


async def verify_live_facts(client, login):
    assessment = {"program_id": "idea-mentoring", "profile_id": "personal-seoul"}
    for outcome, request, applied in (
        ("MATCH", "change-fact", "fact-changed"),
        ("NO_MATCH", "restore-fact", "fact-restored"),
        ("MATCH", "delete-fact", "fact-deleted"),
        ("UNKNOWN", "unknown-fact", "fact-unknown"),
        ("UNKNOWN", "reset-fact", "fact-reset"),
        ("MATCH", None, None),
    ):
        result = await assert_code(client, "POST", f"{BASE}/assessment", 200, headers=login, json=assessment)
        assert result.json()["decision"] == outcome, result.json()
        if request:
            (SIGNALS / request).touch()
            await wait_signal(applied)
    print("Live profile facts, missing and unknown values PASS", flush=True)


async def verify_expected_assessments(client, first, second):
    matrix = json.loads(Path("/tests/expected_assessments.json").read_text())
    for index, profile in enumerate(matrix["profiles"][:-1]):
        login = first if profile.endswith("seoul") else second
        for program, decisions in matrix["programs"].items():
            response = await assert_code(client, "POST", f"{BASE}/assessment", 200, headers=login,
                                         json={"program_id": program, "profile_id": profile})
            assert response.json()["decision"] == decisions[index], (profile, program, response.json())
    print("Connected API assessment matrix (four profiles, 48 results) PASS", flush=True)


async def verify_checklist_layout(page, container):
    checklist = page.locator(container)
    await expect(checklist.get_by_text("예시 기준으로 비교함", exact=True).first).to_be_visible()
    await expect(checklist.get_by_text("직접 확인", exact=True).first).to_be_visible()
    assert await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert await checklist.locator("li, label, label span, .check-notice").evaluate_all(
        "items => items.every(item => item.scrollWidth <= item.clientWidth)"
    )


async def use_browser(engine, *, create):
    browser = await engine.launch()
    page = await browser.new_page(viewport={"width": 390 if create else 1440, "height": 900})
    failures = []
    requests = []
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    await page.goto(f"{ORIGIN}/#detail/youth-rental")
    await verify_checklist_layout(page, ".detail-sidebar .checks-list")
    await page.get_by_label("격리 계정 접속 코드").fill(secret("browser_a"))
    await page.get_by_role("button", name="격리 계정 연결").click()
    await page.get_by_label("서버 프로필").select_option("personal-seoul")
    await expect(page.get_by_text("조건 일치 · MATCH", exact=True)).to_be_visible()
    if create:
        await page.get_by_role("button", name="지원 준비하기", exact=True).click()
        await expect(page.get_by_text("준비 중", exact=True)).to_be_visible()
        for position in (0, 1):
            await page.get_by_role("checkbox").nth(position).check()
            await expect(page.get_by_role("checkbox").nth(position)).to_be_checked()
            await expect(page.get_by_role("checkbox").nth(position)).to_be_enabled()
        await page.get_by_role("button", name="신청 가능으로 표시").click()
        await expect(page.get_by_text("상태 변경 · 신청 가능")).to_be_visible()
        await page.reload()
        await expect(page.get_by_text("상태 변경 · 신청 가능")).to_be_visible()
        await expect(page.get_by_role("checkbox").first).to_be_checked()
        await page.get_by_role("button", name="신청함으로 표시").click()
        await expect(page.get_by_text("상태 변경 · 신청함")).to_be_visible()
    else:
        await page.get_by_role("link", name="내 신청 스페이스", exact=True).click()
        await page.get_by_role("link", name="청년 공공임대주택 신청함").click()
        await expect(page.get_by_text("상태 변경 · 신청함")).to_be_visible()
    await verify_checklist_layout(page, ".workspace-checklist")
    print(f"Workspace checklist at {page.viewport_size['width']}px PASS", flush=True)
    assert not failures, failures
    assert all(url.startswith(ORIGIN) for url in requests), requests
    return browser, page


async def verify_session_notice(page):
    workspace_route = page.url
    marker = "onall.connected.session-seen"
    assert await page.evaluate("(key) => sessionStorage.getItem(key)", marker) == "1"
    # Invalidate the server session without going through the user's sign-out control.
    result = await page.request.post(f"{ORIGIN}{BASE}/logout", headers={"Origin": ORIGIN}, data={})
    assert result.status == 200
    await page.reload()
    await expect(page.get_by_text("연결이 끊겼어요. 접속 코드를 다시 넣으면 저장한 기록은 그대로 있어요.")).to_be_visible()
    await page.get_by_label("격리 계정 접속 코드").fill(secret("browser_a"))
    await page.get_by_role("button", name="격리 계정 연결").click()
    await expect(page.get_by_text("상태 변경 · 추적 완료")).to_be_visible()
    await page.goto(f"{ORIGIN}/#workspaces")
    await page.get_by_role("button", name="격리 계정 연결 해제").click()
    await expect(page.get_by_text("격리 계정으로 연결해 주세요.")).to_be_visible()
    assert await page.evaluate("(key) => sessionStorage.getItem(key)", marker) is None
    assert "#server-workspace/" in workspace_route


async def verify_readme_flow(page):
    await page.goto(f"{ORIGIN}/")
    await expect(page.get_by_text("지역·나이·일자리·사업·주거 표현을 알아들어요.")).to_be_visible()
    await page.get_by_label("지금 어떤 상황인가요?").fill("서울에서 이직과 카페 창업을 함께 고민하고 있어요")
    await page.get_by_role("button", name="지원 알아보기").click()
    await expect(page.get_by_text("새로고침하면 답변이 사라져요.")).to_be_visible()
    await page.get_by_role("button", name="맞아요, 계속하기").click()
    await page.get_by_role("button", name="잘 모르겠어요").click()
    await page.get_by_role("button", name="퇴사했거나 구직 중").click()
    await page.get_by_role("button", name="아직 등록 전이에요").click()
    await page.get_by_role("link", name="샘플 조건 비교하기").click()
    for caption in ("전체 6건", "조건 일치 1건", "추가 확인 3건", "조건 미충족 2건"):
        await expect(page.get_by_role("button", name=caption)).to_be_visible()


async def main():
    async with httpx.AsyncClient(base_url=ORIGIN, timeout=6, trust_env=False) as client:
        await assert_code(client, "GET", "/live", 200)
        await assert_code(client, "GET", "/ready", 200)

        (SIGNALS / "revoke-facts-read").touch()
        await wait_signal("facts-read-revoked")
        await assert_code(client, "GET", "/live", 200)
        unavailable = await assert_code(client, "GET", "/ready", 503)
        assert unavailable.json()["detail"]["error"] == "storage_unavailable"
        (SIGNALS / "grant-facts-read").touch()
        await wait_signal("facts-read-granted")
        await assert_code(client, "GET", "/ready", 200)
        print("Readiness requires profile facts SELECT and recovers when restored PASS", flush=True)

        for path in ("/docs", "/openapi.json", "/internal/eligibility/youth-rental", "/schema.sql"):
            await assert_code(client, "GET", path, 404)
        await assert_code(client, "GET", f"{BASE}/profiles", 401)
        await assert_code(client, "POST", f"{BASE}/session", 403, headers={"Origin": "https://test.invalid"}, json={})
        await assert_code(client, "POST", f"{BASE}/session", 401, headers={"Origin": ORIGIN}, json={"ticket": "0" * 64})
        first = await sign_in(client, "a")
        second = await sign_in(client, "b")
        mcp_auth = {"Authorization": f"Bearer {secret('mcp_a')}", "Origin": ORIGIN}
        await assert_code(client, "GET", f"{BASE}/profiles", 401, headers=mcp_auth)
        await assert_code(client, "GET", f"{BASE}/mcp/workspaces", 401, headers=first)
        await assert_code(client, "POST", f"{BASE}/workspaces", 401, headers=mcp_auth, json={
            "program_id": "youth-rental", "profile_id": "personal-seoul", "intent": "prepare", "request_key": str(uuid4()),
        })
        assessment = {"program_id": "youth-rental", "profile_id": "personal-seoul"}
        await assert_code(client, "POST", f"{BASE}/assessment", 404, headers=second, json=assessment)
        await assert_code(client, "POST", f"{BASE}/assessment", 422, headers=first, json={**assessment, "account_id": "lab-b"})
        no_match = await assert_code(client, "POST", f"{BASE}/assessment", 200, headers=second,
                                     json={**assessment, "profile_id": "personal-busan"})
        assert no_match.json()["decision"] == "NO_MATCH"
        unknown = await assert_code(client, "POST", f"{BASE}/assessment", 200, headers=second,
                                    json={"program_id": "business-coaching", "profile_id": "personal-busan"})
        assert unknown.json()["decision"] == "UNKNOWN"
        await assert_code(client, "POST", f"{BASE}/workspaces", 409, headers=second, json={
            **assessment, "profile_id": "personal-busan", "intent": "prepare", "request_key": str(uuid4()),
        })
        long_body = await client.post(f"{BASE}/session", headers={"Origin": ORIGIN}, json={"ticket": "0" * 17000})
        assert long_body.status_code == 413
        print("API admission, role separation, profile ownership and negative assessments PASS", flush=True)

        await verify_live_facts(client, first)
        await verify_expected_assessments(client, first, second)
        (SIGNALS / "block-publication").touch()
        await wait_signal("publication-blocked")
        blocked = await assert_code(client, "POST", f"{BASE}/workspaces", 409, headers=first,
                                    json={**assessment, "intent": "prepare", "request_key": str(uuid4())})
        assert blocked.json()["detail"]["error"] == "publication_blocked", blocked.json()
        (SIGNALS / "check-blocked-write").touch()
        await wait_signal("publication-restored")

        async with async_playwright() as browsers:
            chromium, browser_page = await use_browser(browsers.chromium, create=True)
            firefox, _ = await use_browser(browsers.firefox, create=False)
            await firefox.close()
            print("Chromium create/check/apply and Firefox re-open from persisted API state PASS", flush=True)

            request_key = str(uuid4())
            command = {**assessment, "intent": "prepare", "request_key": request_key}
            duplicate, duplicate_again = await asyncio.gather(*[
                assert_code(client, "POST", f"{BASE}/workspaces", 200, headers=first, json=command) for _ in range(2)
            ])
            workspace_id = duplicate.json()["id"]
            assert duplicate_again.json()["id"] == workspace_id
            assert len((await assert_code(client, "GET", f"{BASE}/workspaces", 200, headers=first)).json()["workspaces"]) == 1
            conflicting = await assert_code(client, "POST", f"{BASE}/workspaces", 409, headers=first,
                                            json={**command, "program_id": "youth-training"})
            assert conflicting.json()["detail"]["error"] == "idempotency_key_conflict"
            await assert_code(client, "GET", f"{BASE}/workspaces/{workspace_id}", 404, headers=second)
            await assert_code(client, "GET", f"{BASE}/mcp/workspaces/{workspace_id}", 404,
                              headers={"Authorization": f"Bearer {secret('mcp_b')}"})
            await assert_code(client, "POST", f"{BASE}/workspaces/{workspace_id}/events", 404, headers=second,
                              json={"request_key": str(uuid4()), "revision": 0, "event": {"type": "advance", "stage": "COMPLETED"}})
            await assert_code(client, "POST", f"{BASE}/workspaces/{workspace_id}/events", 409, headers=first,
                              json={"request_key": str(uuid4()), "revision": 0, "event": {"type": "advance", "stage": "COMPLETED"}})
            before = (await assert_code(client, "GET", f"{BASE}/workspaces/{workspace_id}", 200, headers=first)).json()
            assert before["stage"] == "APPLIED" and before["revision"] == 4
            print("Concurrent retries, cross-actor resource denial, stale-write check PASS", flush=True)

            params = StdioServerParameters(command="python", args=["/connected/mcp_connected.py"])
            async with stdio_client(params) as (reader, writer):
                async with ClientSession(reader, writer) as mcp:
                    await mcp.initialize()
                    assert {tool.name for tool in (await mcp.list_tools()).tools} == {"list_workspaces", "get_workspace", "get_eligibility"}
                    report = await mcp.call_tool("get_eligibility", {"program_id": "youth-rental"})
                    assert not report.isError and report.structuredContent["decision"] == "MATCH"
                    owned = await mcp.call_tool("get_workspace", {"workspace_id": workspace_id})
                    assert not owned.isError and owned.structuredContent["stage"] == "APPLIED"
                    (SIGNALS / "stop-db").touch()
                    await wait_signal("db-down")
                    await assert_code(client, "GET", "/live", 200)
                    await assert_code(client, "GET", "/ready", 503)
                    await assert_code(client, "GET", f"{BASE}/workspaces", 503, headers=first)
                    complete = {"request_key": str(uuid4()), "revision": before["revision"],
                                "event": {"type": "advance", "stage": "COMPLETED"}}
                    event_path = f"{BASE}/workspaces/{workspace_id}/events"
                    await assert_code(client, "POST", event_path, 503, headers=first, json=complete)
                    assert (await mcp.call_tool("list_workspaces", {})).isError
                    await browser_page.reload()
                    await expect(browser_page.get_by_text("저장소에 연결할 수 없어요.", exact=False)).to_be_visible()
                    (SIGNALS / "start-db").touch()
                    await wait_signal("db-restored")
                    await expect(browser_page.get_by_role("button", name="다시 시도")).to_be_visible()
                    await browser_page.get_by_role("button", name="다시 시도").click()
                    await expect(browser_page.get_by_text("상태 변경 · 신청함")).to_be_visible()
                    after = (await assert_code(client, "GET", f"{BASE}/workspaces/{workspace_id}", 200, headers=first)).json()
                    assert before == after
                    recovered = await mcp.call_tool("list_workspaces", {})
                    assert not recovered.isError and recovered.structuredContent["workspaces"][0]["id"] == workspace_id
                    done = (await assert_code(client, "POST", event_path, 200, headers=first, json=complete)).json()
                    duplicate_done = (await assert_code(client, "POST", event_path, 200, headers=first, json=complete)).json()
                    assert done == duplicate_done and done["stage"] == "COMPLETED" and done["revision"] == before["revision"] + 1
            await verify_session_notice(browser_page)
            await verify_readme_flow(browser_page)
            print("Session notices and unchanged README example (6 / 1 / 3 / 2) PASS", flush=True)
            await chromium.close()
        print("DB stop, HTTP 503 and liveness, browser/MCP recovery, one-time retry of the failed write PASS", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
