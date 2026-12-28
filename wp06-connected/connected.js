"use strict";

(() => {
    const base = "/v1/connected";
    const stages = ["PREPARING", "READY_TO_APPLY", "APPLIED", "COMPLETED"];
    const stageLabels = ["준비 중", "신청 가능", "신청함", "추적 완료"];
    const decisions = { MATCH: "조건 일치", NO_MATCH: "조건 미충족", UNKNOWN: "추가 확인 필요" };
    const labels = {
        ...decisions,
        workspace_changed: "다른 화면에서 기록이 변경됐어요. 새로 확인해 주세요.",
        publication_blocked: "판정 근거를 확인하지 못해 스페이스를 만들지 않았어요. 다시 시도해 주세요.",
    };

    const sessionMarker = "onall.connected.session-seen";

    function setSessionSeen(seen) {
        try {
            if (seen) sessionStorage.setItem(sessionMarker, "1");
            else sessionStorage.removeItem(sessionMarker);
        } catch {
            // Browsers may disable session storage. Login still works.
        }
    }

    function sessionMessage() {
        try {
            if (sessionStorage.getItem(sessionMarker) === "1") {
                return "연결이 끊겼어요. 접속 코드를 다시 넣으면 저장한 기록은 그대로 있어요.";
            }
        } catch {
            // Fall back to the first-connection message without storage.
        }
        return "격리 계정으로 연결해 주세요.";
    }

    async function request(path, payload) {
        let response;
        try {
            response = await fetch(base + path, {
                credentials: "same-origin",
                signal: AbortSignal.timeout(5000),
                ...(payload === undefined ? {} : {
                    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
                }),
            });
        } catch {
            throw Object.assign(new Error("서버에 연결할 수 없어요."), { status: 503 });
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
            const message = response.status === 503 ? "저장소에 연결할 수 없어요. 잠시 후 다시 시도해 주세요."
                : response.status === 401 ? sessionMessage()
                    : labels[body.detail?.error] || "요청을 처리할 수 없어요.";
            throw Object.assign(new Error(message), { status: response.status });
        }
        return body;
    }

    function button(label, handler, style = "primary-button") {
        const control = node("button", style, label);
        control.type = "button";
        control.addEventListener("click", handler);
        return control;
    }

    function alertText() {
        const alert = node("p", "field-error");
        alert.setAttribute("role", "alert");
        return alert;
    }

    function loginForm(onLogin) {
        const form = node("form", "connected-form");
        const field = node("div", "form-field");
        const label = node("label", "", "격리 계정 접속 코드");
        const input = node("input");
        input.type = "password";
        input.autocomplete = "off";
        input.required = true;
        input.maxLength = 64;
        input.id = "isolated-ticket";
        label.htmlFor = input.id;
        field.append(label, input);
        const submit = node("button", "primary-button", "격리 계정 연결");
        const error = alertText();
        form.append(field, submit, error);
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            submit.disabled = true;
            try {
                await request("/session", { ticket: input.value });
                setSessionSeen(true);
                input.value = "";
                if (form.isConnected) onLogin();
            } catch (failure) {
                error.textContent = failure.message;
            } finally {
                submit.disabled = false;
            }
        });
        return form;
    }

    function showFailure(area, failure, retry) {
        const error = alertText();
        error.textContent = failure.message;
        area.replaceChildren(error,
            failure.status === 401 ? loginForm(retry) : button("다시 시도", retry, "secondary-button"));
    }

    function preparation(program) {
        const route = location.hash;
        const area = node("div", "connected-controls");
        const panel = detailSection("서버 신청 스페이스", [
            node("p", "section-note", "격리 계정의 프로필과 기존 ON:ALL 판정 규칙으로 준비 가능 여부를 확인합니다."), area,
        ]);
        panel.classList.add("connected-detail-state");
        const load = async () => {
            area.replaceChildren(node("p", "connected-status", "프로필을 확인하고 있어요."));
            try {
                const { profiles } = await request("/profiles");
                const select = node("select");
                select.id = "server-profile";
                select.add(new Option("프로필 선택", ""));
                profiles.forEach(({ id, label }) => select.add(new Option(label, id)));
                const label = node("label", "", "서버 프로필");
                label.htmlFor = select.id;
                const field = node("div", "form-field");
                field.append(label, select);
                const assessment = node("div", "connected-controls");
                assessment.setAttribute("aria-live", "polite");
                select.addEventListener("change", async () => {
                    const profile = select.value;
                    assessment.replaceChildren();
                    if (!profile) return;
                    select.disabled = true;
                    try {
                        const result = await request("/assessment", { program_id: program.id, profile_id: profile });
                        const status = node("p", "connected-status", `${decisions[result.decision]} · ${result.decision}`);
                        const facts = node("ul", "checks-list");
                        result.evidence.forEach(({ label, status: outcome }) => {
                            facts.append(node("li", "", `${label} · ${decisions[outcome] || outcome}`));
                        });
                        assessment.append(status, facts);
                        if (result.decision === "MATCH") {
                            const key = crypto.randomUUID();
                            const error = alertText();
                            const create = button("지원 준비하기", async () => {
                                create.disabled = select.disabled = true;
                                try {
                                    const result = await request("/workspaces", {
                                        program_id: program.id, profile_id: profile, intent: "prepare", request_key: key,
                                    });
                                    if (area.isConnected && route === location.hash) location.hash = `server-workspace/${result.id}`;
                                } catch (failure) {
                                    error.textContent = failure.message;
                                } finally {
                                    create.disabled = select.disabled = false;
                                }
                            });
                            assessment.append(create, error);
                        }
                    } catch (failure) {
                        showFailure(assessment, failure, load);
                    } finally {
                        select.disabled = false;
                    }
                });
                area.replaceChildren(field, assessment);
            } catch (failure) {
                showFailure(area, failure, load);
            }
        };
        load();
        return panel;
    }

    function workspaceRoute(route) {
        const view = byId("workspace-view");
        const heading = node("h1", "", "내 신청 스페이스");
        heading.id = "workspace-title";
        heading.tabIndex = -1;
        const hero = node("div", "detail-hero tone-welfare");
        hero.append(heading, node("p", "", "격리 계정의 지원 준비 기록"));
        const area = node("div", "connected-controls");
        view.replaceChildren(hero, area);
        const id = route.startsWith("#server-workspace/") ? route.slice("#server-workspace/".length) : "";
        const path = id ? `/workspaces/${encodeURIComponent(id)}` : "/workspaces";
        const load = async () => {
            if (!area.isConnected) return;
            area.replaceChildren(node("p", "connected-status", "저장된 기록을 확인하고 있어요."));
            try {
                const data = await request(path);
                if (!area.isConnected) return;
                if (id) renderWorkspace(area, data, path, load);
                else renderList(area, data.workspaces, load);
            } catch (failure) {
                if (area.isConnected) showFailure(area, failure, load);
            }
        };
        load();
    }

    function renderList(area, workspaces, reload) {
        const list = node("div", "workspace-list");
        for (const workspace of workspaces) {
            const link = node("a", "workspace-list-item");
            link.href = `#server-workspace/${workspace.id}`;
            link.append(node("strong", "", workspace.title), node("span", "status-chip neutral", stageLabels[stages.indexOf(workspace.stage)]));
            list.append(link);
        }
        const error = alertText();
        const signout = button("격리 계정 연결 해제", async () => {
            try {
                await request("/logout", {});
                setSessionSeen(false);
                reload();
            } catch (failure) {
                error.textContent = failure.message;
            }
        }, "secondary-button");
        if (!workspaces.length) list.append(node("p", "empty-state", "아직 저장된 스페이스가 없어요. 지원 상세에서 준비를 시작할 수 있습니다."));
        area.replaceChildren(list, signout, error);
    }

    function renderWorkspace(area, item, path, reload) {
        const list = node("ul", "workspace-checklist");
        const history = node("ol", "workspace-history");
        const error = alertText();
        const index = stages.indexOf(item.stage);
        let pending = false;
        const save = async (event, control, revert = () => {}) => {
            if (pending) {
                revert();
                return;
            }
            pending = control.disabled = true;
            const payload = { revision: item.revision, request_key: crypto.randomUUID(), event };
            const attempt = async () => {
                try {
                    const updated = await request(`${path}/events`, payload);
                    if (area.isConnected) renderWorkspace(area, updated, path, reload);
                } catch (failure) {
                    revert();
                    if (!area.isConnected) return;
                    error.replaceChildren(document.createTextNode(failure.message), document.createTextNode(" "),
                        failure.status === 503 ? button("변경 다시 시도", attempt, "secondary-button")
                            : button("기록 다시 열기", reload, "secondary-button"));
                }
            };
            await attempt();
        };
        for (const [position, itemCheck] of item.checklist.entries()) {
            const input = node("input");
            input.type = "checkbox";
            input.checked = itemCheck.checked;
            input.disabled = index >= 2;
            input.addEventListener("change", () => save({ type: "check", index: position, checked: input.checked }, input,
                () => { input.checked = itemCheck.checked; }));
            const label = node("label");
            label.append(input, node("span", "", itemCheck.text), node("small", "check-notice", checkNotice(itemCheck.kind)));
            const row = node("li");
            row.append(label);
            list.append(row);
        }
        for (const event of item.history.slice().reverse()) {
            const row = node("li");
            row.append(node("strong", "", event.label.replace(/PREPARING|READY_TO_APPLY|APPLIED|COMPLETED/g,
                (stage) => stageLabels[stages.indexOf(stage)])));
            const time = node("time", "", new Date(event.at).toLocaleString("ko-KR"));
            time.dateTime = event.at;
            row.append(time);
            history.append(row);
        }
        const controls = [node("p", "connected-status", stageLabels[index])];
        if (index < 3) {
            const advance = button(`${stageLabels[index + 1]}으로 표시`, () => save({ type: "advance", stage: stages[index + 1] }, advance));
            advance.disabled = index < 2 && item.checklist.some((entry) => !entry.checked);
            controls.push(advance);
        }
        const back = node("a", "text-button return-link", "← 내 신청 스페이스 목록");
        back.href = "#workspaces";
        const layout = node("div", "detail-columns");
        const side = node("div", "detail-sidebar");
        side.append(detailSection("준비 상태", controls), detailSection("변경 이력", [history]));
        layout.append(detailSection("준비 체크리스트", [list]), side);
        area.replaceChildren(back, node("h2", "", item.title), error, layout);
    }

    window.onallConnected = { preparation, workspaceRoute };
})();
