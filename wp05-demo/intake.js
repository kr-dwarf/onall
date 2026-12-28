"use strict";

const INTAKE_QUESTIONS = {
    region: {
        label: "지역",
        title: "어느 지역의 지원을 알아볼까요?",
        options: { 서울: "서울", 경기: "경기", 인천: "인천", 부산: "부산", 대전: "대전", 광주: "광주", 기타: "기타 지역" },
    },
    age: { label: "연령대", title: "어느 연령대에 해당하나요?", options: AGE_GROUPS },
    employment: {
        label: "일자리 상황",
        title: "현재 일자리 상황은 어떤가요?",
        options: { seeking: "퇴사했거나 구직 중", working: "일하고 있어요" },
    },
    business: {
        label: "사업자등록",
        title: "현재 사업자등록이 되어 있나요?",
        options: { unregistered: "아직 등록 전이에요", registered: "등록했어요", closed: "폐업 후 다시 준비 중이에요" },
    },
    income_asset: {
        label: "소득·자산",
        title: "가구 소득·자산이 예시 기준에 해당하나요?",
        options: { within: "예시 기준 이내", over: "예시 기준 초과" },
    },
    home_ownership: {
        label: "주택 보유",
        title: "가구에 보유한 주택이 있나요?",
        options: { none: "무주택", own: "주택 있음" },
    },
    housing: {
        label: "주거 지원",
        title: "어떤 주거 지원을 우선 볼까요?",
        options: { rental: "임대주택", costs: "월세·주거비" },
    },
};
let guidedSession = null;

function readStatement(message) {
    const domains = [];
    if (/복지|지원금|생활비|돌봄|육아|아이(?!디어|템|콘|돌(?!봄)|스크림|패드|폰|티)|자녀|퇴사|실직/.test(message)) domains.push("welfare");
    if (/취업|일자리|이직|퇴사|구직|직업|실직/.test(message)) domains.push("jobs");
    if (/창업|사업|카페|가게|폐업|소상공인/.test(message)) domains.push("startup");
    const homeMessage = message.replace(/모집|편집|수집|채집|집중|집계|집행|집단|집착/g, "");
    if (/주거|임대|월세|전세|이사|주택/.test(message) || /집/.test(homeMessage)) domains.push("housing");

    const hints = {};
    const region = message.match(/서울|경기|인천|부산|대전|광주/);
    if (region) hints.region = region[0];
    const age = message.match(/(?:^|\D)(\d{1,2})\s*(?:세|살)/);
    if (age) {
        const years = Number(age[1]);
        hints.age = years <= 18 ? "teen" : years <= 34 ? "young" : years <= 64 ? "adult" : "senior";
    }
    if (/퇴사|구직|실직|무직/.test(message)) hints.employment = "seeking";
    if (/폐업/.test(message)) hints.business = "closed";
    if (/등록 전|아직.*등록.*안/.test(message)) hints.business = "unregistered";
    if (/월세|주거비/.test(message)) hints.housing = "costs";
    else if (/임대주택|공공임대/.test(message)) hints.housing = "rental";

    const required = ["region", "age"];
    if (domains.includes("jobs")) required.push("employment");
    if (domains.includes("startup")) required.push("business");
    if (domains.includes("welfare") || domains.includes("housing")) required.push("income_asset");
    if (domains.includes("housing")) required.push("home_ownership", "housing");
    return { domains, required, hints, facts: {}, programs: [] };
}

function configureIntake() {
    const input = byId("intake-message");
    const error = byId("intake-error");
    const start = (statement) => {
        if (!statement.trim() || statement.length > 180) {
            error.textContent = "알아보고 싶은 상황을 180자 이내로 적어 주세요.";
            error.hidden = false;
            input.setAttribute("aria-invalid", "true");
            input.focus();
            return;
        }
        error.hidden = true;
        input.removeAttribute("aria-invalid");
        guidedSession = readStatement(statement.trim());
        location.hash = "intake";
    };
    byId("intake-form").addEventListener("submit", (event) => {
        event.preventDefault();
        start(input.value);
    });
    for (const button of document.querySelectorAll(".intake-example")) {
        button.addEventListener("click", () => {
            input.value = button.dataset.prompt;
            start(input.value);
        });
    }
}

function sampleEvidence(program, facts) {
    const rules = [
        { fact: "region", values: program.regions },
        { fact: "age", values: program.ages },
        ...program.rules,
    ].filter(({ values }) => values.length);
    if (!rules.length) {
        return [program.unrestricted
            ? { label: "적용 조건", state: "범위 전체", kind: "neutral", explanation: "이 샘플은 별도 제한이 없어요." }
            : { label: "적용 조건", state: "입력 필요", kind: "review", explanation: "이 샘플의 판정 기준은 추가 확인이 필요해요." }];
    }
    return rules.map(({ fact, values }) => {
        const { label, options } = INTAKE_QUESTIONS[fact];
        const value = facts[fact];
        const range = values.map((allowed) => options[allowed]).join(", ");
        if (!Object.hasOwn(options, value)) return { label, state: "입력 필요", kind: "review", explanation: `샘플 조건은 ${range}입니다. 아직 확인하지 않았어요.` };
        const selected = options[value] || value;
        if (values.includes(value)) return { label, state: "일치", kind: "match", explanation: `‘${selected}’ 조건이 이 샘플에 포함돼요.` };
        return { label, state: "범위 밖", kind: "review", explanation: `‘${selected}’는 샘플 범위(${range})에 포함되지 않아요.` };
    });
}

function guidedEvidence(program) {
    return sampleEvidence(program, guidedSession.facts);
}

function guidedStatus(items) {
    if (items.some(({ state }) => state === "범위 밖")) return { decision: "NO_MATCH", label: "샘플 조건 미충족", kind: "review", rank: 2 };
    if (items.some(({ kind }) => kind === "review")) return { decision: "UNKNOWN", label: "추가 확인 필요", kind: "review", rank: 1 };
    return { decision: "MATCH", label: "샘플 조건 일치", kind: "match", rank: 0 };
}

function showIntakeContent(heading, content, backLabel = "← 지원 탐색으로", backTarget = "#explore") {
    heading.id = "intake-title";
    heading.tabIndex = -1;
    const back = node("a", "text-button return-link", backLabel);
    back.href = backTarget;
    byId("intake-view").replaceChildren(back, content);
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
}

function editGuidedAnswer(key, returnTo) {
    guidedSession.editing = { key, returnTo };
    location.hash = "#intake";
}

function guidedAnswerSummary(returnTo) {
    const edits = node("ul", "guided-facts");
    for (const key of guidedSession.required) {
        const question = INTAKE_QUESTIONS[key];
        const value = guidedSession.facts[key];
        const answered = Object.hasOwn(guidedSession.facts, key);
        const caption = question.options[value] || (answered ? "미확인" : "답변 전");
        const display = value ? caption : `${question.label} ${caption}`;
        const button = node("button", "secondary-button", `${display} · 수정`);
        button.setAttribute("aria-label", `${question.title} 현재 답 ${caption}, 수정`);
        button.type = "button";
        button.addEventListener("click", () => editGuidedAnswer(key, returnTo));
        const item = node("li");
        item.append(button);
        edits.append(item);
    }
    return edits;
}

function renderGuidedReview() {
    const heading = node("h1", "", "답변을 확인해 주세요");
    const panel = node("div", "guided-panel");
    const proceed = node("a", "primary-button guided-proceed", "샘플 조건 비교하기 →");
    proceed.href = "#guided-results";
    const unknown = guidedSession.required.filter((key) => guidedSession.facts[key] === "").length;
    panel.append(heading, guidedAnswerSummary("#intake-review"));
    if (unknown) {
        panel.append(node("p", "guided-verification", `미확인 답변 ${unknown}개가 있어요. 해당 조건이 필요한 결과에는 ‘추가 확인 필요’가 표시됩니다.`));
    }
    panel.append(proceed);
    showIntakeContent(heading, panel);
}

function renderGuidedRecovery() {
    const heading = node("h1", "", "이전 답변을 다시 시작해 주세요");
    const panel = node("div", "guided-panel");
    const restart = node("a", "primary-button guided-proceed", "상황으로 지원 알아보기 →");
    restart.href = "#intake-form";
    panel.append(heading, node("p", "section-note", "상황 답변은 열린 화면에서만 사용해요. 저장한 신청 스페이스는 계속 열어볼 수 있어요."), restart);
    const workspaceLink = node("a", "text-button recovery-workspace", "내 신청 스페이스");
    workspaceLink.href = "#workspaces";
    panel.append(workspaceLink);
    showIntakeContent(heading, panel);
}

function renderIntake(route) {
    if (route !== "#intake") delete guidedSession.editing;
    const pending = guidedSession.required.find((item) => !Object.hasOwn(guidedSession.facts, item));
    if (route !== "#intake" && pending) {
        location.replace("#intake");
        return;
    }
    if (route === "#guided-results") {
        renderGuidedResults();
        return;
    }
    if (route === "#intake-review") {
        renderGuidedReview();
        return;
    }
    const session = guidedSession;
    if (!session.confirmedHints && Object.keys(session.hints).length) {
        const heading = node("h1", "", "입력에서 파악한 상황을 확인해 주세요");
        const panel = node("div", "guided-panel");
        const known = Object.entries(session.hints).map(([field, value]) => INTAKE_QUESTIONS[field].options[value]);
        const accept = node("button", "primary-button", "맞아요, 계속하기");
        const skip = node("button", "secondary-button", "직접 답하기");
        accept.addEventListener("click", () => {
            Object.assign(session.facts, session.hints);
            session.confirmedHints = true;
            renderIntake("#intake");
        });
        skip.addEventListener("click", () => {
            session.confirmedHints = true;
            renderIntake("#intake");
        });
        const actions = node("div", "guided-answers");
        actions.append(accept, skip);
        panel.append(heading, node("p", "section-note", "새로고침하면 답변이 사라져요."),
            node("p", "guided-verification", known.join(" · ")), actions);
        showIntakeContent(heading, panel);
        return;
    }
    const key = session.editing?.key || pending;
    if (!key) {
        location.hash = "#intake-review";
        return;
    }
    const question = INTAKE_QUESTIONS[key];
    const heading = node("h1", "", question.title);
    const panel = node("div", "guided-panel");
    panel.append(heading, node("p", "section-note", "새로고침하면 답변이 사라져요."));
    if (key === "income_asset" || key === "home_ownership") {
        panel.append(node("p", "section-note", "시연용 예시 구간이에요. 실제 금액과 자격 기준은 공식 안내를 확인해 주세요."));
    }
    const proposed = session.hints[key];
    if (proposed) {
        panel.append(node("p", "section-note", `입력에서 ‘${question.options[proposed]}’로 읽었어요. 맞는 답을 선택해 주세요.`));
    }
    const selectAnswer = (value) => {
        session.facts[key] = value;
        if (session.editing) {
            const { returnTo } = session.editing;
            delete session.editing;
            if (returnTo === "#intake") renderIntake("#intake");
            else location.hash = returnTo;
        } else {
            renderIntake("#intake");
        }
    };
    const answers = node("div", "guided-answers");
    for (const [value, label] of Object.entries(question.options)) {
        const button = node("button", "secondary-button", label);
        button.type = "button";
        button.addEventListener("click", () => selectAnswer(value));
        answers.append(button);
    }
    const unknown = node("button", "text-button", "잘 모르겠어요");
    unknown.type = "button";
    unknown.addEventListener("click", () => selectAnswer(""));
    const answerForm = node("form", "guided-answer-form");
    const input = node("input");
    input.maxLength = 80;
    input.placeholder = "또는 직접 답하기";
    input.setAttribute("aria-label", "답 직접 입력");
    input.setAttribute("aria-describedby", "guided-answer-error");
    const submit = node("button", "primary-button", "답변 확인");
    const error = node("p", "field-error");
    error.id = "guided-answer-error";
    error.setAttribute("role", "alert");
    error.hidden = true;
    answerForm.append(input, submit, error);
    answerForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const value = input.value.trim();
        const exact = Object.keys(question.options).find((option) => value === question.options[option]);
        const inferred = readStatement(value).hints[key];
        if (exact || inferred) selectAnswer(exact || inferred);
        else {
            error.textContent = "이 답을 샘플 조건으로 확인하기 어려워요. 위 선택지나 ‘잘 모르겠어요’를 선택해 주세요.";
            error.hidden = false;
            input.setAttribute("aria-invalid", "true");
            input.focus();
        }
    });
    input.addEventListener("input", () => {
        error.hidden = true;
        input.removeAttribute("aria-invalid");
    });
    const previous = session.required[session.required.indexOf(key) - 1];
    if (previous && !session.editing && Object.hasOwn(session.facts, previous)) {
        const correct = node("button", "text-button", "이전 답변 수정");
        correct.type = "button";
        correct.addEventListener("click", () => {
            session.editing = { key: previous, returnTo: "#intake" };
            renderIntake("#intake");
        });
        panel.append(correct);
    }
    panel.append(answers, answerForm, unknown);
    const returnTo = session.editing?.returnTo;
    const returnLabels = { "#guided-results": "← 결과로 돌아가기", "#intake-review": "← 답변 검토로 돌아가기" };
    showIntakeContent(heading, panel, returnLabels[returnTo], returnLabels[returnTo] ? returnTo : undefined);
}

function renderGuidedResults() {
    const session = guidedSession;
    const heading = node("h1", "", "먼저 확인해 볼 지원");
    const panel = node("div", "guided-results");
    const summary = node("div", "guided-panel");
    const domains = session.domains.length ? session.domains : Object.keys(SAMPLE_CATEGORIES);
    const results = SAMPLE_PROGRAMS.filter((program) => domains.includes(program.category)).map((program) => {
        const evidence = guidedEvidence(program);
        return { program, status: guidedStatus(evidence), evidence };
    });
    session.programs = results.map(({ program }) => program.id);
    const verification = node("p", "guided-verification", "샘플 조건과 비교한 결과예요. 실제 요건과 마감은 기관 공식 안내를 확인하세요.");
    const answers = node("details", "guided-answer-disclosure");
    answers.open = matchMedia("(min-width: 761px)").matches;
    answers.append(node("summary", "", "답변 확인·수정"), guidedAnswerSummary("#guided-results"));
    summary.append(heading, node("p", "section-note", domains.map((domain) => SAMPLE_CATEGORIES[domain].name).join(" · ")),
        answers, verification);
    panel.append(summary);
    const housingPreference = session.facts.housing;
    const preferredHousing = housingPreference === "costs" ? "rent-cost" : "youth-rental";
    const rank = (entry) => entry.status.rank * 2 - Number(housingPreference && entry.program.id === preferredHousing ? 1 : 0);
    results.sort((left, right) => rank(left) - rank(right));
    const cards = node("div", "result-grid");
    const filterGroup = node("div", "guided-filters");
    filterGroup.setAttribute("role", "group");
    filterGroup.setAttribute("aria-label", "결과 상태");
    const report = node("p", "section-note");
    report.setAttribute("role", "status");
    const choices = [
        { id: "all", label: "전체" },
        { id: 0, label: "조건 일치" },
        { id: 1, label: "추가 확인" },
        { id: 2, label: "조건 미충족" },
    ];
    const buttons = new Map();
    const showResults = (filter) => {
        session.resultFilter = filter;
        for (const [id, button] of buttons) button.setAttribute("aria-pressed", String(filter === id));
        const visible = results.filter(({ status }) => filter === "all" || status.rank === filter);
        report.textContent = `${visible.length}건 표시`;
        if (!visible.length) {
            const empty = node("div", "empty-state");
            const all = node("button", "secondary-button", "전체 결과 보기");
            all.type = "button";
            all.addEventListener("click", () => {
                showResults("all");
                buttons.get("all").focus();
            });
            empty.append(node("h3", "", "이 상태에 해당하는 샘플이 없어요"), all);
            cards.replaceChildren(empty);
            return;
        }
        cards.replaceChildren(...visible.map(({ program, status, evidence }) => {
            const card = resultCard(program);
            card.querySelector(".status-chip").replaceWith(node("span", `status-chip ${status.kind}`, status.label));
            card.querySelector(".card-link").href = `#guided-detail/${program.id}`;
            const reasoning = node("p", "section-note", evidence.map(({ label, state }) => `${label} ${state}`).join(" · "));
            card.insertBefore(reasoning, card.querySelector(".card-footer"));
            return card;
        }));
    };
    for (const { id, label } of choices) {
        const count = id === "all" ? results.length : results.filter(({ status }) => status.rank === id).length;
        const button = node("button", "secondary-button", `${label} ${count}건`);
        button.type = "button";
        button.addEventListener("click", () => showResults(id));
        buttons.set(id, button);
        filterGroup.append(button);
    }
    panel.append(filterGroup, report, cards);
    showResults(session.resultFilter ?? "all");
    showIntakeContent(heading, panel);
}
