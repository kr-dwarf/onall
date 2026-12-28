"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const sandbox = vm.createContext({});
for (const name of ["samples.js", "workspace.js", "intake.js"]) {
    const file = path.join(__dirname, "..", "wp05-demo", name);
    vm.runInContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file });
}

if (process.argv[2] === "--json") {
    sandbox.profiles = JSON.parse(fs.readFileSync(0, "utf8"));
    const outcomes = vm.runInContext(`profiles.map(profile => Object.fromEntries(
        SAMPLE_PROGRAMS.map(program => [program.id, assessDemoProfile(program, profile)])
    ))`, sandbox);
    console.log(JSON.stringify(outcomes));
} else {
    sandbox.expected = JSON.parse(fs.readFileSync(path.join(__dirname, "expected_assessments.json"), "utf8")).programs;
    vm.runInContext(`
        for (const program of SAMPLE_PROGRAMS) {
            assert.equal(assessDemoProfile(program, {}), program.id === "housing-guide" ? "MATCH" : "UNKNOWN", program.id);
        }
        const emptyRule = { regions: [], ages: [], rules: [{ fact: "business", values: [] }] };
        assert.equal(assessDemoProfile(emptyRule, { business: "registered" }), "UNKNOWN");
        assert.equal(assessDemoProfile({ ...emptyRule, ages: ["adult"] }, { age: "adult", business: "registered" }), "MATCH");
        const statements = [
            ["좋은 아이디어로 창업하고 싶어요", "startup"],
            ["훈련생 모집 공고를 찾아요", ""],
            ["영상 편집 일자리 구해요", "jobs"],
            ["아이 돌봄", "welfare"],
            ["집을 구해요", "housing"],
            ["이사할 집", "housing"],
            ["아이들과 살아요", "welfare"],
            ["아이와 살 곳", "welfare"],
            ["아이에게 필요한 지원", "welfare"],
            ["집값이 부담돼요", "housing"],
            ["우리집 구해요", "housing"],
            ["집세가 밀렸어요", "housing"],
            ["집수리 지원", "housing"],
        ];
        for (const [statement, domains] of statements) {
            assert.equal(readStatement(statement).domains.join(","), domains, statement);
        }
        for (const program of SAMPLE_PROGRAMS) {
            assert.equal(assessDemoProfile(program, DEMO_PROFILES[0]), expected[program.id][0], program.id);
            assert.equal(assessDemoProfile(program, DEMO_PROFILES[1]), expected[program.id][3], program.id);
        }
        const welfare = readStatement("생활비 지원을 찾아요").required;
        assert.ok(welfare.includes("income_asset") && !welfare.includes("home_ownership"));
        const housing = readStatement("월세 지원을 찾아요").required;
        assert.ok(housing.includes("income_asset") && housing.includes("home_ownership"));
        const jobAndStartup = readStatement("서울에서 이직과 카페 창업을 함께 고민하고 있어요");
        assert.ok(!jobAndStartup.required.includes("income_asset") && !jobAndStartup.required.includes("home_ownership"));
        guidedSession = { ...jobAndStartup, facts: { region: "서울", age: "", employment: "seeking", business: "unregistered" } };
        const counts = [0, 0, 0];
        for (const program of SAMPLE_PROGRAMS.filter(program => jobAndStartup.domains.includes(program.category))) {
            counts[guidedStatus(guidedEvidence(program)).rank]++;
        }
        assert.equal(counts.join(","), "1,3,2");
        const program = SAMPLE_PROGRAMS.find(program => program.id === "youth-rental");
        const profile = DEMO_PROFILES[0];
        const workspace = {
            version: 1, programId: program.id, profileId: profile.id,
            checklist: [{ id: 0, text: "이전에 저장한 준비 항목", provenance: "AI_SUGGESTED" }],
            events: [{ type: "created" }, { type: "checked", item: 0 }],
        };
        globalThis.localStorage = { getItem: () => JSON.stringify(workspace) };
        assert.ok(workspaceState(readWorkspace(program, profile)).allChecked);
    `, Object.assign(sandbox, { assert }));
    console.log("Offline assessment and Korean intake checks PASS");
}
