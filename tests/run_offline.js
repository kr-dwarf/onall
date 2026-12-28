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
    vm.runInContext(`
        for (const program of SAMPLE_PROGRAMS) {
            assert.equal(assessDemoProfile(program, {}), program.id === "housing-guide" ? "MATCH" : "UNKNOWN", program.id);
        }
        const expected = [
            ["좋은 아이디어로 창업하고 싶어요", "startup"],
            ["훈련생 모집 공고를 찾아요", ""],
            ["영상 편집 일자리 구해요", "jobs"],
            ["아이 돌봄", "welfare"],
            ["집을 구해요", "housing"],
            ["이사할 집", "housing"],
        ];
        for (const [statement, domains] of expected) {
            assert.equal(readStatement(statement).domains.join(","), domains, statement);
        }
        for (const [id, profile] of [["business-coaching", 0], ["career-return", 1], ["job-coaching", 1]]) {
            assert.equal(assessDemoProfile(SAMPLE_PROGRAMS.find(program => program.id === id), DEMO_PROFILES[profile]), "NO_MATCH", id);
        }
    `, Object.assign(sandbox, { assert }));
    console.log("Offline assessment and Korean intake checks PASS");
}
