import json
import shutil
import subprocess
import unittest

from test_assessment import ROOT, assess, load_catalog

PROFILES = [
    {"region": "서울", "age": "young", "employment": "seeking", "business": "unregistered", "income_asset": "within", "home_ownership": "none"},
    {"region": "서울", "age": "young", "employment": "working", "business": "registered", "income_asset": "within", "home_ownership": "none"},
    {"region": "부산", "age": "adult", "employment": "seeking", "home_ownership": "none"},
    {"region": "부산", "age": "adult", "employment": "working", "business": "registered", "income_asset": "over", "home_ownership": "own"},
    {},
]


class ParityTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "Node is required for offline/connected parity")
    def test_every_program_matches_the_offline_decision(self):
        programs = load_catalog()["programs"]
        self.assertEqual(len(programs), 12)
        result = subprocess.run(["node", str(ROOT / "tests/run_offline.js"), "--json"],
                                input=json.dumps(PROFILES), capture_output=True, text=True, check=True, timeout=20)
        offline = json.loads(result.stdout)
        expected = json.loads((ROOT / "tests/expected_assessments.json").read_text(encoding="utf-8"))["programs"]
        for index, facts in enumerate(PROFILES):
            for program in programs:
                with self.subTest(profile=index, program=program["id"]):
                    decision = assess(program, "test", facts)[0].decision.value
                    self.assertEqual(decision, expected[program["id"]][index])
                    self.assertEqual(offline[index][program["id"]], decision)
