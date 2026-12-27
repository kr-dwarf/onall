"use strict";

const byId = (id) => document.getElementById(id);
const form = byId("filters");
const fields = { region: byId("region"), age: byId("age"), query: byId("query") };
const resultGrid = byId("result-grid");
const categories = new Map();
const approvedSourceHosts = new Set(["www.bokjiro.go.kr", "www.work24.go.kr", "www.k-startup.go.kr", "www.myhome.go.kr"]);
let filters = { category: "", region: "", age: "", query: "" };

function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function icon(category) {
    const element = node("span", `icon icon-${category}`);
    element.setAttribute("aria-hidden", "true");
    return element;
}

function conditions(program, context = filters) {
    return [
        { label: "지역", options: program.regions, selected: context.region },
        { label: "연령대", options: program.ages.map((age) => AGE_GROUPS[age]), selected: AGE_GROUPS[context.age] || "" },
    ].map(({ label, options, selected }) => {
        if (!options.length) return { label, state: "범위 전체", kind: "neutral", explanation: "이 샘플에는 별도 제한이 없어요." };
        const range = options.join(", ");
        if (!selected) return { label, state: "입력 필요", kind: "review", explanation: `샘플 조건은 ${range}입니다. 아직 선택하지 않았어요.` };
        if (options.includes(selected)) return { label, state: "일치", kind: "match", explanation: `선택한 ${selected} 조건이 이 샘플에 포함돼요.` };
        return { label, state: "범위 밖", kind: "review", explanation: `선택한 ${selected}는 이 샘플 범위(${range})에 포함되지 않아요.` };
    });
}

function isVisible(program) {
    if (filters.category && filters.category !== program.category) return false;
    if (conditions(program).some((condition) => condition.state === "범위 밖")) return false;
    const haystack = [program.title, program.description, SAMPLE_CATEGORIES[program.category].name, ...program.tags].join(" ").toLocaleLowerCase("ko");
    return filters.query.toLocaleLowerCase("ko").split(/\s+/).every((word) => haystack.includes(word));
}

function resultCard(program) {
    const card = node("article", "result-card");
    const top = node("div", "card-top");
    const identity = node("span", `card-category tone-${program.category}`);
    identity.append(icon(program.category), node("span", "", SAMPLE_CATEGORIES[program.category].name));
    const evaluated = conditions(program);
    let status = { kind: "neutral", label: "별도 제한 없음" };
    if (evaluated.some((item) => item.kind === "review")) {
        status = { kind: "review", label: "조건 확인" };
    } else if (evaluated.some((item) => item.kind === "match")) {
        status = { kind: "match", label: "샘플 조건 일치" };
    }
    top.append(identity, node("span", `status-chip ${status.kind}`, status.label));
    const heading = node("h3", "", program.title);
    const description = node("p", "card-description", program.description);
    const footer = node("div", "card-footer");
    const source = node("span", "card-source", SAMPLE_SOURCES[program.category].name);
    const link = node("a", "card-link", "상세 보기 →");
    link.href = `#detail/${program.id}`;
    link.setAttribute("aria-label", `${program.title} 상세 보기`);
    footer.append(source, link);
    card.append(top, heading, description, footer);
    return card;
}

function renderResults() {
    const matches = SAMPLE_PROGRAMS.filter(isVisible);
    byId("result-count").textContent = `${matches.length}건`;
    const summary = [filters.category ? SAMPLE_CATEGORIES[filters.category].name : "전체 분야", filters.region, AGE_GROUPS[filters.age], filters.query ? `“${filters.query}”` : ""].filter(Boolean);
    byId("results-summary").textContent = `${summary.join(" · ")}의 샘플 결과입니다.`;
    const hasFilter = Object.values(filters).some(Boolean);
    byId("reset-filters").hidden = !hasFilter;
    byId("all-fields").setAttribute("aria-pressed", String(!filters.category));
    for (const [key, button] of categories) button.setAttribute("aria-pressed", String(filters.category === key));
    if (matches.length) {
        resultGrid.replaceChildren(...matches.map(resultCard));
        return;
    }
    const empty = node("div", "empty-state");
    const reset = node("button", "secondary-button", "조건 초기화");
    reset.type = "button";
    reset.addEventListener("click", resetFilters);
    empty.append(node("h3", "", "입력 조건에 맞는 샘플이 없어요"), node("p", "", "검색어를 바꾸거나 지역·연령대 조건을 넓혀보세요."), reset);
    resultGrid.replaceChildren(empty);
}

function showQueryError(message) {
    const error = byId("query-error");
    error.textContent = message;
    error.hidden = !message;
    if (message) fields.query.setAttribute("aria-invalid", "true");
    else fields.query.removeAttribute("aria-invalid");
}

function resetFilters() {
    form.reset();
    showQueryError("");
    filters = { category: "", region: "", age: "", query: "" };
    renderResults();
    byId("results-title").focus();
}

function renderCategories() {
    for (const [key, category] of Object.entries(SAMPLE_CATEGORIES)) {
        const button = node("button", `category-card tone-${key}`);
        button.type = "button";
        const badge = node("span", "category-icon");
        badge.append(icon(key));
        const body = node("span", "category-text");
        body.append(node("strong", "", category.name), node("span", "", category.description));
        const arrow = node("span", "category-arrow", "↗");
        arrow.setAttribute("aria-hidden", "true");
        button.append(badge, body, arrow);
        button.addEventListener("click", () => {
            filters.category = filters.category === key ? "" : key;
            renderResults();
        });
        byId("categories").append(button);
        categories.set(key, button);
    }
}

function detailSection(title, elements) {
    const section = node("section", "detail-section");
    section.append(node("h2", "", title), ...elements);
    return section;
}

function renderDetail(program, fromIntake = false) {
    const source = SAMPLE_SOURCES[program.category];
    const detailHero = node("div", `detail-hero tone-${program.category}`);
    const label = node("div", "detail-label");
    label.append(icon(program.category), node("span", "", SAMPLE_CATEGORIES[program.category].name), node("span", "detail-sample", "샘플 지원"));
    const heading = node("h1", "", program.title);
    heading.id = "detail-title";
    heading.tabIndex = -1;
    detailHero.append(label, heading, node("p", "", program.description));

    byId("detail-back").href = fromIntake ? "#guided-results" : "#results";
    const evidence = node("ul", "evidence-list");
    const evaluated = fromIntake ? guidedEvidence(program) : conditions(program);
    for (const item of evaluated) {
        const row = node("li", "evidence-row");
        const top = node("div", "evidence-heading");
        top.append(node("strong", "", item.label), node("span", `status-chip ${item.kind}`, item.state));
        row.append(top, node("p", "", item.explanation));
        evidence.append(row);
    }
    const checks = node("ul", "checks-list");
    for (const check of program.checks) checks.append(node("li", "", check));

    const columns = node("div", "detail-columns");
    const evidenceNote = fromIntake ? "상황에서 확인한 조건을 이 합성 예시의 기준과 비교했어요." : "탐색에서 선택한 검색 조건을 이 샘플의 기준과 비교했어요.";
    columns.append(detailSection("판단 근거", [node("p", "section-note", evidenceNote), evidence]));
    const sourceLink = node("a", "primary-button", `${source.name}에서 확인 ↗`);
    const address = new URL(source.url);
    if (address.protocol === "https:" && approvedSourceHosts.has(address.hostname) && !address.username && !address.password) {
        sourceLink.href = address.href;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
    }
    const side = node("div", "detail-sidebar");
    side.append(detailSection("공식 출처", [node("strong", "source-name", source.name), node("p", "section-note", source.agency), node("p", "section-note source-note", "이 카드는 시연용 예시입니다. 실제 공고와 요건은 공식 사이트에서 확인하세요."), sourceLink]));
    side.append(detailSection("신청 전 확인할 조건", [checks]));
    columns.append(side);
    const status = fromIntake ? guidedStatus(evaluated) : null;
    if (status) label.append(node("span", `status-chip ${status.kind}`, status.label));
    let preparation;
    if (window.onallConnected && (!status || status.rank === 0)) {
        preparation = window.onallConnected.preparation(program);
    } else if (status && status.rank !== 0) {
        const review = node("a", "text-button return-link", "상황 답변 다시 확인 →");
        review.href = "#intake-review";
        preparation = detailSection("내 신청 스페이스", [
            node("p", "section-note", "현재 상황 답변에서 샘플 조건 일치가 확인되면 지원 준비를 시작할 수 있어요."), review,
        ]);
        preparation.classList.add("preparation-blocked");
    } else {
        preparation = renderPreparation(program);
    }
    byId("detail-content").replaceChildren(detailHero, columns, preparation);
    showView("detail");
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
}

function showView(view) {
    for (const name of ["explore", "detail", "workspace", "intake"]) byId(`${name}-view`).hidden = view !== name;
    for (const name of ["explore", "workspace"]) {
        const current = name === (view === "workspace" ? "workspace" : "explore");
        const link = byId(`${name}-nav`);
        link.classList.toggle("nav-current", current);
        if (current) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }
}

function syncLocation() {
    const route = location.hash;
    if (["#intake", "#intake-review", "#guided-results"].includes(route)) {
        showView("intake");
        if (guidedSession) renderIntake(route);
        else renderGuidedRecovery();
        return;
    }
    if (route === "#workspaces" || route.startsWith("#workspace/") || route.startsWith("#server-workspace/")) {
        showView("workspace");
        if (window.onallConnected) window.onallConnected.workspaceRoute(route);
        else renderWorkspaceRoute(route);
        byId("workspace-title").focus({ preventScroll: true });
        window.scrollTo(0, 0);
        return;
    }
    const guidedDetail = route.startsWith("#guided-detail/");
    if (guidedDetail && !guidedSession?.programs.includes(route.split("/")[1])) {
        showView("intake");
        renderGuidedRecovery();
        return;
    }
    if (guidedDetail || route.startsWith("#detail/")) {
        const program = SAMPLE_PROGRAMS.find((item) => route.split("/")[1] === item.id && route.split("/").length === 2);
        if (program) {
            renderDetail(program, guidedDetail && Boolean(guidedSession?.programs.includes(program.id)));
            return;
        }
        location.replace("#results");
    }
    showView("explore");
    if (location.hash === "#results") {
        byId("results-title").focus({ preventScroll: true });
        byId("results").scrollIntoView();
    } else if (route === "#intake-form") {
        byId("intake-message").focus();
    } else if (route === "#explore" || route === "#fields") {
        byId(route.slice(1)).scrollIntoView();
    }
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = fields.query.value;
    if (value.length > 60 || /[\u0000-\u001f\u007f]/.test(value)) {
        showQueryError("검색어를 특수 제어문자 없이 60자 이내로 입력해 주세요.");
        fields.query.focus();
        return;
    }
    showQueryError("");
    filters = { ...filters, region: fields.region.value, age: fields.age.value, query: value.trim() };
    renderResults();
    if (location.hash !== "#results") location.hash = "results";
    else syncLocation();
});

fields.query.addEventListener("input", () => showQueryError(""));
byId("reset-filters").addEventListener("click", resetFilters);
byId("all-fields").addEventListener("click", () => { filters.category = ""; renderResults(); });
for (const button of document.querySelectorAll(".open-guide")) button.addEventListener("click", () => byId("guide").showModal());
window.addEventListener("hashchange", syncLocation);

renderCategories();
renderResults();
configureIntake();
syncLocation();
