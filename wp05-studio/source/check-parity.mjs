// Compare this screen's catalogue and decisions with wp05-demo, the default screen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createServer} from 'vite';

const root = new URL('../../', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), 'utf8');

const sandbox = vm.createContext({});
for (const name of ['samples.js', 'workspace.js', 'intake.js']) vm.runInContext(read(`wp05-demo/${name}`), sandbox);
const demo = vm.runInContext('({SAMPLE_PROGRAMS, assessDemoProfile, readStatement})', sandbox);
const plain = (value) => JSON.parse(JSON.stringify(value));

const server = await createServer({
  root: new URL('.', import.meta.url).pathname,
  server: {middlewareMode: true, hmr: false, watch: null},
  appType: 'custom',
  logLevel: 'error',
});
try {
  const {SAMPLE_PROGRAMS, FACT_VALUES} = await server.ssrLoadModule('/src/data/onallCatalog.ts');
  const engine = await server.ssrLoadModule('/src/engine/eligibility.ts');
  const store = await server.ssrLoadModule('/src/engine/workspaceStore.ts');
  const decide = (program, facts) =>
    engine.evaluateRuleTree(program, engine.buildFactsFromProfile(facts), 'parity').decision;

  assert.equal(SAMPLE_PROGRAMS.length, 12);
  for (const original of plain(demo.SAMPLE_PROGRAMS)) {
    const copy = SAMPLE_PROGRAMS.find(({id}) => id === original.id);
    assert.ok(copy, original.id);
    for (const [field, value] of Object.entries(original)) assert.deepEqual(copy[field], value, `${original.id}.${field}`);
  }

  const {profiles, programs: expected} = JSON.parse(read('tests/expected_assessments.json'));
  const facts = {
    'personal-seoul': {region: '서울', age: 'young', employment: 'seeking', business: 'unregistered', income_asset: 'within', home_ownership: 'none'},
    'business-seoul': {region: '서울', age: 'young', employment: 'working', business: 'registered', income_asset: 'within', home_ownership: 'none'},
    'personal-busan': {region: '부산', age: 'adult', employment: 'seeking', home_ownership: 'none'},
    'business-busan': {region: '부산', age: 'adult', employment: 'working', business: 'registered', income_asset: 'over', home_ownership: 'own'},
    empty: {},
  };
  profiles.forEach((name, index) => {
    for (const program of SAMPLE_PROGRAMS) {
      assert.equal(decide(program, facts[name]), expected[program.id][index], `${name} ${program.id}`);
    }
  });

  // Every combination of every answer, "not answered" included.
  let combinations = [{}];
  for (const key of ['region', 'age', 'employment', 'business', 'income_asset', 'home_ownership']) {
    combinations = combinations.flatMap((base) => ['', ...FACT_VALUES[key]].map((value) => ({...base, [key]: value})));
  }
  let compared = 0;
  for (const combination of combinations) {
    for (const program of SAMPLE_PROGRAMS) {
      const original = demo.SAMPLE_PROGRAMS.find(({id}) => id === program.id);
      if (decide(program, combination) !== demo.assessDemoProfile(original, combination)) {
        assert.fail(`${program.id} ${JSON.stringify(combination)}`);
      }
      compared++;
    }
  }

  const sentence = '서울에서 이직과 카페 창업을 함께 고민하고 있어요';
  const session = engine.readStatement(sentence);
  const saved = engine.createProfileFromIntake(facts['personal-seoul'], session, 0);
  assert.ok(!JSON.stringify(saved).includes(sentence.slice(0, 10)), 'the typed sentence must not be saved');
  for (const key of [store.WORKSPACE_PREFIX, store.PROFILES_STORAGE_KEY, store.PRIVACY_STORAGE_KEY]) {
    assert.ok(key.startsWith('onall.studio.'), `${key} would share storage with wp05-demo`);
  }
  console.log(`Studio screen parity PASS (${compared} decisions compared)`);
} finally {
  await server.close();
}
