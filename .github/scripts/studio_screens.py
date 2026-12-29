"""Open the swap-in screen in Chrome, walk through all seven sections and photograph them."""

import json
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
STUDIO = ROOT / "wp05-studio"
TEXT = {
    "ko": {
        "sentence": "서울에서 이직과 카페 창업을 함께 고민하고 있어요", "send": "상황 분석하기", "yes": "맞아요",
        "unsure": "잘 모르겠어요", "seeking": "퇴사했거나 구직 중", "unregistered": "아직 등록 전이에요",
        "done": "상황 진단 답변이 아래 12건 전체의", "rental": "청년 공공임대주택", "create": "지원 준비하기 (신청 스페이스 생성)",
        "make_profile": "이 답변으로 새 프로필 만들기", "workspace": "내 신청 스페이스", "profiles": "프로필 · 시뮬레이터",
        "over": "예시 기준 초과", "compare": "지원 비교 · 중복 점검", "mcp": "개인 AI · MCP/API", "trust": "출처 · 개인정보 관리",
        "example": "브라우저 안에서 만든 예시 응답, 실제 서버 연결 아님", "erase": "모든 로컬 스페이스 · 커스텀 프로필 완전 삭제",
        "confirm": "완전 삭제 실행", "not_saved": "입력한 문장은 저장하지 않아요",
    },
    "en": {
        "sentence": "I'm in Seoul, thinking about a job change and opening a café", "send": "Analyze situation",
        "yes": "Yes, that's right", "unsure": "I'm not sure", "seeking": "Left job / job seeking",
        "unregistered": "Not registered yet", "done": "Your intake answers are now reflected across all 12",
        "rental": None, "create": "Start preparing (Create workspace)", "make_profile": "Create new profile from these answers",
        "workspace": "Application Spaces", "profiles": "Profiles & Simulator", "over": "Above sample threshold",
        "compare": "Compare & Overlaps", "mcp": "Personal AI · MCP/API", "trust": "Provenance & Privacy",
        "example": "Example response generated in browser — not a live server connection",
        "erase": "Erase all local workspaces & custom profiles", "confirm": "Confirm full erasure",
        "not_saved": "The sentence you typed is not saved",
    },
}


def storage(page):
    return page.evaluate("() => ({...localStorage})")


def watch(page, origin):
    problems = []
    page.on("pageerror", lambda error: problems.append(f"page error: {error}"))
    page.on("console", lambda message: problems.append(message.text) if message.type in {"error", "warning"} else None)
    page.on("request", lambda request: None if request.url.startswith(origin) else problems.append(f"request: {request.url}"))
    return problems


def assert_whole_words(page, name):
    """Fail when a Korean word is split across two lines."""
    split = page.evaluate("""() => {
        const found = [];
        const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
            for (const word of texts.currentNode.data.matchAll(/[가-힣]{2,}/g)) {
                const range = document.createRange();
                range.setStart(texts.currentNode, word.index);
                range.setEnd(texts.currentNode, word.index + word[0].length);
                const lines = new Set([...range.getClientRects()].map((box) => Math.round(box.top)));
                if (lines.size > 1) found.push(word[0] + " in: " + texts.currentNode.data.trim().slice(0, 50));
            }
        }
        return found;
    }""")
    assert not split, f"{name} splits words: {split}"


def assert_fits(page, name):
    width, limit = page.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
    assert width <= limit, f"{name} overflows sideways: {width} > {limit}"


def walk(browser, origin, lang, output, width):
    """Return after visiting every section; save pictures when output is set."""
    text = TEXT[lang]
    context = browser.new_context(viewport={"width": width, "height": 1400 if width >= 1024 else 900}, device_scale_factor=2, locale=f"{lang}-KR")
    page = context.new_page()
    problems = watch(page, origin)
    wide = width >= 1024

    def shot(name):
        page.mouse.move(0, 0)
        page.evaluate("() => { document.activeElement?.blur(); scrollTo(0, 0); }")
        expect(page.locator("[role=status][aria-live=polite]")).to_have_count(0, timeout=8000)
        assert_fits(page, f"{name} at {width}px")
        assert_whole_words(page, f"{name} at {width}px")
        words = page.locator("body").inner_text()
        assert not any(bad in words for bad in ("undefined", "NaN", "[object")), f"{name} shows a missing value"
        if output:
            page.screenshot(path=output / f"{name}.{lang}.png", full_page=True, animations="disabled")

    def go(section):
        if not wide:
            page.get_by_role("button", name="메뉴 열기" if lang == "ko" else "Open navigation menu").click()
        page.locator("aside:visible nav").get_by_role("button", name=section).click()

    # A record left by the default screen must survive everything done here.
    page.goto(origin)
    page.evaluate("() => localStorage.setItem('onall.demo.workspace.v1:youth-rental:personal-seoul', 'default screen record')")
    page.get_by_role("button", name=lang.upper(), exact=True).click()

    page.get_by_role("textbox").first.fill(text["sentence"])
    page.get_by_role("button", name=text["send"]).click()
    shot("1-intake")
    page.get_by_role("button", name=text["yes"]).last.click()
    page.get_by_role("button", name=text["unsure"], exact=True).click()
    page.get_by_role("button", name=text["seeking"], exact=True).click()
    page.get_by_role("button", name=text["unregistered"], exact=True).click()
    expect(page.get_by_text(text["done"])).to_be_visible()
    shot("2-results")

    page.locator("article").first.get_by_role("button").first.click()
    page.get_by_role("button", name=text["make_profile"]).first.click()
    saved = storage(page)
    assert text["sentence"][:12] not in json.dumps(saved, ensure_ascii=False), "the typed sentence was saved"
    assert text["not_saved"] in json.dumps(saved, ensure_ascii=False), "no profile was made from the answers"
    go(text["profiles"])
    shot("custom-profile")

    # Intake answers end with the page; continue with the built-in Seoul profile.
    page.reload()
    page.locator("article", has_text="청년 공공임대주택" if lang == "ko" else "Youth Public Rental").get_by_role("button").first.click()
    shot("3-detail")
    page.get_by_role("button", name=text["create"]).click()
    page.locator("button[aria-pressed=false]:has(svg.lucide-square)").first.click()
    shot("4-workspace")
    go(text["profiles"])
    page.get_by_role("button", name=text["over"], exact=True).click()
    shot("5-profiles")
    go(text["compare"])
    shot("6-compare")
    go(text["mcp"])
    expect(page.get_by_text(text["example"]).first).to_be_visible()
    shot("7-ai-mcp")
    go(text["trust"])
    shot("8-trust")

    page.get_by_role("button", name=text["erase"]).click()
    page.get_by_role("button", name=text["confirm"]).click()
    left = storage(page)
    assert left["onall.demo.workspace.v1:youth-rental:personal-seoul"] == "default screen record", left
    assert not any(key.startswith("onall.studio.workspace") for key in left), left
    assert not problems, problems
    context.close()
    print(f"Studio screen {lang} at {width}px PASS", flush=True)


def main():
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    origin = f"http://127.0.0.1:{port}/"
    server = subprocess.Popen([sys.executable, str(ROOT / "wp05-demo/serve.py"), "--port", str(port), "--screen", "studio"])
    try:
        for _ in range(50):
            try:
                urlopen(origin, timeout=1).close()
                break
            except OSError:
                time.sleep(0.1)
        with sync_playwright() as engine:
            browser = engine.chromium.launch(channel="chrome")
            for lang in TEXT:
                walk(browser, origin, lang, output, 1360)
                walk(browser, origin, lang, None, 390)
            # Double click: the same files opened without any server.
            page = browser.new_page()
            address = (STUDIO / "index.html").as_uri()
            problems = watch(page, STUDIO.as_uri())
            page.goto(address)
            expect(page.locator("article")).to_have_count(12)
            assert page.evaluate("() => getComputedStyle(document.querySelector('aside')).position") == "sticky"
            assert not problems, problems
            print("Studio screen opened as a file PASS", flush=True)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)


if __name__ == "__main__":
    main()
