"use strict";

const DEMO_PROFILES = [
    { id: "personal-seoul", label: "가상 개인 프로필", region: "서울", age: "young", employment: "seeking", business: "unregistered", income_asset: "within", home_ownership: "none" },
    { id: "business-busan", label: "가상 사업 프로필", region: "부산", age: "adult", employment: "working", business: "registered", income_asset: "over", home_ownership: "own" },
];
const WORKSPACE_STATES = [
    { id: "preparing", label: "준비 중", nextAction: "신청 가능으로 표시" },
    { id: "ready_to_apply", label: "신청 가능", nextAction: "신청함으로 표시" },
    { id: "applied", label: "신청함", nextAction: "추적 완료로 표시" },
    { id: "completed", label: "추적 완료" },
];
const WORKSPACE_PREFIX = "onall.demo.workspace.v1:";
const workspaceClock = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" });
let activeDemoProfile = "";

function workspaceKey(program, profile) {
    return `${WORKSPACE_PREFIX}${program.id}:${profile.id}`;
}

function workspaceRoute(program, profile) {
    return `#workspace/${program.id}/${profile.id}`;
}

function assessDemoProfile(program, profile) {
    if (!profile) return "UNKNOWN";
    return guidedStatus(sampleEvidence(program, profile)).decision;
}

function checkNotice(kind) {
    return kind === "rule" ? "예시 기준으로 비교함" : "직접 확인";
}

function readWorkspace(program, profile) {
    const raw = localStorage.getItem(workspaceKey(program, profile));
    if (raw === null) return null;
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || saved.programId !== program.id || saved.profileId !== profile.id ||
        !Array.isArray(saved.checklist) || !Array.isArray(saved.events) || saved.events[0]?.type !== "created") {
        throw new Error("Unreadable demo workspace");
    }
    return saved;
}

function workspaceState(workspace) {
    const checked = new Set();
    let stage = 0;
    for (const event of workspace.events) {
        if (event.type === "stage") stage = event.stage;
        if (event.type === "checked") checked.add(event.item);
        if (event.type === "unchecked") checked.delete(event.item);
    }
    const allChecked = workspace.checklist.every((item) => checked.has(item.id));
    return { checked, stage, allChecked };
}

function writeWorkspace(program, profile, getChange) {
    const key = workspaceKey(program, profile);
    const update = () => {
        const current = readWorkspace(program, profile);
        const changed = getChange(current);
        if (changed && changed !== current) localStorage.setItem(key, JSON.stringify(changed));
        return changed || current;
    };
    // Serialize read/modify/write across tabs in browsers with Web Locks.
    if (navigator.locks) return navigator.locks.request(key, update);
    return Promise.resolve().then(update);
}

function createWorkspace(program, profile) {
    if (assessDemoProfile(program, profile) !== "MATCH") return Promise.resolve(null);
    return writeWorkspace(program, profile, (current) => current || {
        version: 1,
        programId: program.id,
        profileId: profile.id,
        createdFromEligibilityContext: {
            status: "MATCH",
            region: profile.region,
            age: profile.age,
        },
        checklist: program.checks.map((item, id) => ({ ...item, id, provenance: "AI_SUGGESTED" })),
        events: [{ type: "created", at: new Date().toISOString() }],
    });
}

function canAdvance(program, profile, state) {
    if (state.stage === 2) return true;
    return state.stage < 2 && state.allChecked && assessDemoProfile(program, profile) === "MATCH";
}

function updateWorkspace(program, profile, change) {
    return writeWorkspace(program, profile, (current) => {
        if (!current) return null;
        const state = workspaceState(current);
        if (change.type === "advance") {
            if (change.from !== state.stage || !canAdvance(program, profile, state)) return current;
            change = { type: "stage", stage: state.stage + 1 };
        } else {
            const knownItem = current.checklist.some((item) => item.id === change.item);
            const alreadySet = state.checked.has(change.item) === (change.type === "checked");
            if (state.stage >= 2 || !knownItem || alreadySet) return current;
        }
        return { ...current, events: [...current.events, { ...change, at: new Date().toISOString() }] };
    });
}

function profileLabel(profile) {
    return `${profile.label} · ${profile.region} · ${AGE_GROUPS[profile.age]}`;
}

function workspaceNextAction(workspace, state) {
    if (state.stage === 3) return "추적 완료";
    if (state.stage === 2) return "결과 안내를 확인한 뒤 추적을 완료하세요.";
    const unchecked = workspace.checklist.find((item) => !state.checked.has(item.id));
    if (unchecked) return `${unchecked.text} 확인하기`;
    return state.stage === 1 ? "공식 공고에서 실제 접수 방법을 확인하세요." : "준비 상태를 신청 가능으로 표시하세요.";
}

function renderPreparation(program) {
    const field = node("div", "form-field profile-field");
    const label = node("label", "", "가상 프로필");
    const select = node("select");
    select.id = "demo-profile";
    label.htmlFor = select.id;
    select.add(new Option("가상 프로필 선택", ""));
    for (const profile of DEMO_PROFILES) select.add(new Option(profileLabel(profile), profile.id));
    select.value = activeDemoProfile;
    const wrap = node("div", "select-wrap");
    wrap.append(select);
    field.append(label, wrap);

    const assessment = node("p", "workspace-assessment");
    assessment.setAttribute("role", "status");
    const button = node("button", "primary-button", "지원 준비하기");
    button.type = "button";
    const existing = node("a", "primary-button", "신청 스페이스 열기");
    const alert = node("p", "field-error");
    alert.setAttribute("role", "alert");
    alert.hidden = true;
    const refresh = () => {
        const profile = DEMO_PROFILES.find(({ id }) => id === select.value);
        const status = assessDemoProfile(program, profile);
        const messages = {
            MATCH: ["샘플 조건 일치 · MATCH", "match"],
            NO_MATCH: ["샘플 조건 범위 밖 · NO_MATCH", "review"],
            UNKNOWN: ["가상 프로필을 선택해 주세요", "neutral"],
        };
        const [text, tone] = messages[status];
        assessment.replaceChildren(node("span", `status-chip ${tone}`, text));
        if (profile) {
            assessment.append(node("span", "section-note", conditions(program, profile).map((item) => `${item.label} ${item.state}`).join(" · ")));
        }
        let saved = false;
        alert.hidden = true;
        try {
            saved = Boolean(profile && readWorkspace(program, profile));
        } catch {
            alert.textContent = "이 브라우저에서 신청 준비 기록을 읽을 수 없어요.";
            alert.hidden = false;
        }
        button.hidden = saved;
        button.disabled = status !== "MATCH" || !alert.hidden;
        existing.hidden = !saved;
        if (saved) existing.href = workspaceRoute(program, profile);
    };
    select.addEventListener("change", () => {
        activeDemoProfile = select.value;
        refresh();
    });
    button.addEventListener("click", async () => {
        const profile = DEMO_PROFILES.find(({ id }) => id === select.value);
        button.disabled = true;
        select.disabled = true;
        try {
            const saved = await createWorkspace(program, profile);
            if (saved && button.isConnected && /^#(?:guided-)?detail\//.test(location.hash)) {
                location.hash = workspaceRoute(program, profile);
            }
        } catch {
            alert.textContent = "저장에 실패했어요. 브라우저의 사이트 데이터 설정을 확인해 주세요.";
            alert.hidden = false;
        } finally {
            select.disabled = false;
            button.disabled = assessDemoProfile(program, profile) !== "MATCH";
        }
    });
    refresh();
    const panel = detailSection("내 신청 스페이스", [
        node("p", "section-note", "가상 프로필로 샘플 조건을 확인하고, 맞으면 준비 체크리스트를 시작할 수 있어요."),
        field, assessment, button, existing, alert,
    ]);
    panel.classList.add("preparation-panel");
    return panel;
}

function workspaceHeading(title) {
    const heading = node("h1", "", title);
    heading.id = "workspace-title";
    heading.tabIndex = -1;
    return heading;
}

function renderWorkspaceList(route) {
    const items = node("div", "workspace-list");
    let unavailable = false;
    for (const program of SAMPLE_PROGRAMS) {
        for (const profile of DEMO_PROFILES) {
            try {
                const saved = readWorkspace(program, profile);
                if (!saved) continue;
                const link = node("a", "workspace-list-item");
                const state = workspaceState(saved);
                link.href = workspaceRoute(program, profile);
                link.append(node("strong", "", program.title), node("span", "status-chip match", WORKSPACE_STATES[state.stage].label),
                    node("span", "workspace-list-profile", profileLabel(profile)),
                    node("p", "workspace-list-next", workspaceNextAction(saved, state)));
                items.append(link);
            } catch {
                unavailable = true;
            }
        }
    }
    const heading = node("div", "detail-hero tone-welfare");
    heading.append(workspaceHeading("내 신청 스페이스"), node("p", "", "이 브라우저에 저장된 샘플 지원 준비 기록입니다."));
    if (route !== "#workspaces") {
        items.prepend(node("p", "field-error", "요청한 스페이스를 이 브라우저에서 찾을 수 없어요."));
    }
    if (unavailable) items.prepend(node("p", "field-error", "읽을 수 없는 신청 준비 기록이 있어요."));
    if (!items.querySelector("a")) {
        const link = node("a", "text-button", "지원 탐색하기 →");
        link.href = "#explore";
        items.append(detailSection("저장된 스페이스가 없어요", [
            node("p", "section-note", "지원 상세에서 가상 프로필로 MATCH를 확인한 뒤 ‘지원 준비하기’를 눌러보세요."), link,
        ]));
    }
    byId("workspace-view").replaceChildren(heading, items);
}

function workspaceEventLabel(event, workspace) {
    if (event.type === "created") return "신청 스페이스 생성 · 준비 중";
    if (event.type === "stage") return `상태 변경 · ${WORKSPACE_STATES[event.stage].label}`;
    const item = workspace.checklist.find(({ id }) => id === event.item);
    return `${event.type === "checked" ? "체크 완료" : "체크 해제"} · ${item.text}`;
}

function renderWorkspace(program, profile, workspace) {
    const route = workspaceRoute(program, profile);
    const state = workspaceState(workspace);
    const stage = WORKSPACE_STATES[state.stage];
    const back = node("a", "text-button return-link", "← 내 신청 스페이스 목록");
    back.href = "#workspaces";
    const hero = node("div", `detail-hero tone-${program.category}`);
    hero.append(node("div", "detail-label", "내 신청 스페이스 · 샘플"), workspaceHeading(program.title),
        node("p", "", profileLabel(profile)));
    const error = node("p", "field-error");
    error.setAttribute("role", "alert");
    error.hidden = true;

    const persist = async (change, control) => {
        control.disabled = true;
        try {
            const next = await updateWorkspace(program, profile, change);
            if (location.hash !== route) return;
            if (next) renderWorkspace(program, profile, next);
            else renderWorkspaceList(route);
            const target = change.type === "advance" ? byId("workspace-current-stage") : byId(`workspace-check-${change.item}`);
            (target || byId("workspace-title")).focus({ preventScroll: true });
        } catch {
            control.disabled = false;
            if (control.type === "checkbox") control.checked = state.checked.has(change.item);
            error.textContent = "변경 내용을 저장하지 못했어요. 브라우저 저장 설정을 확인해 주세요.";
            error.hidden = false;
        }
    };

    const checklist = node("ul", "workspace-checklist");
    for (const item of workspace.checklist) {
        const check = node("input");
        check.type = "checkbox";
        check.id = `workspace-check-${item.id}`;
        check.checked = state.checked.has(item.id);
        check.disabled = state.stage >= 2;
        check.addEventListener("change", () => persist({ type: check.checked ? "checked" : "unchecked", item: item.id }, check));
        const label = node("label");
        label.append(check, node("span", "", item.text), node("small", "check-notice", checkNotice(item.kind ?? program.checks[item.id]?.kind)));
        const row = node("li");
        row.append(label);
        checklist.append(row);
    }
    const progress = node("ol", "workspace-progress");
    for (const [index, step] of WORKSPACE_STATES.entries()) {
        const item = node("li", index <= state.stage ? "reached" : "", step.label);
        if (index === state.stage) {
            item.id = "workspace-current-stage";
            item.tabIndex = -1;
            item.setAttribute("aria-current", "step");
        }
        progress.append(item);
    }
    const eligibility = assessDemoProfile(program, profile);
    const hint = node("p", "section-note");
    const controls = [progress, hint];
    if (state.stage < 2 && eligibility !== "MATCH") {
        hint.textContent = "현재 가상 프로필이 샘플 조건을 충족하지 않아요. 이전 준비 기록은 열어볼 수 있어요.";
    } else if (state.stage < 2 && !state.allChecked) {
        hint.textContent = "체크리스트를 완료하면 다음 상태로 이동할 수 있어요.";
    } else if (state.stage === 3) {
        hint.textContent = "이 스페이스에서 신청 추적을 완료했어요.";
    } else {
        hint.textContent = "여기서는 준비 상태를 직접 기록해요. 실제 접수는 기관 공식 사이트에서 진행합니다.";
    }
    if (stage.nextAction) {
        const advance = node("button", "primary-button workspace-advance", stage.nextAction);
        advance.type = "button";
        advance.disabled = !canAdvance(program, profile, state);
        advance.addEventListener("click", () => persist({ type: "advance", from: state.stage }, advance));
        controls.push(advance);
    }

    const history = node("ol", "workspace-history");
    for (const event of workspace.events.slice().reverse()) {
        const item = node("li");
        const time = node("time", "", workspaceClock.format(new Date(event.at)));
        time.dateTime = event.at;
        item.append(node("strong", "", workspaceEventLabel(event, workspace)), time);
        history.append(item);
    }
    const programLink = node("a", "text-button", "지원 상세와 공식 안내 ↗");
    programLink.href = `#detail/${program.id}`;
    const columns = node("div", "detail-columns");
    const sidebar = node("div", "detail-sidebar");
    sidebar.append(detailSection("준비 상태", controls), detailSection("변경 이력", [history]));
    columns.append(detailSection("준비 체크리스트", [
        node("p", "section-note", `${state.checked.size}/${workspace.checklist.length} 완료 · 공식 제출 요건은 기관 안내에서 확인하세요.`),
        checklist, programLink,
    ]), sidebar);
    const nextAction = detailSection("다음 할 일", [node("p", "section-note", workspaceNextAction(workspace, state))]);
    nextAction.classList.add("workspace-next-action");
    byId("workspace-view").replaceChildren(back, hero, error, nextAction, columns);
}

function renderWorkspaceRoute(route) {
    const [, programId, profileId, extra] = route.split("/");
    const program = SAMPLE_PROGRAMS.find(({ id }) => id === programId);
    const profile = DEMO_PROFILES.find(({ id }) => id === profileId);
    if (program && profile && extra === undefined) {
        try {
            const saved = readWorkspace(program, profile);
            if (saved) {
                activeDemoProfile = profile.id;
                renderWorkspace(program, profile, saved);
                return;
            }
        } catch {
            // The list reports inaccessible records and keeps other records available.
        }
    }
    renderWorkspaceList(route);
}
