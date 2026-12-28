import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for directory in ("wp06-connected", "wp05-demo", "wp09-candidate"):
    sys.path.insert(0, str(ROOT / directory))

from assessment import assess
from catalog import load_catalog


class AssessmentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.programs = {program["id"]: program for program in load_catalog()["programs"]}

    def decision(self, program_id, facts):
        return assess(self.programs[program_id], "test", facts)[0].decision.value

    def test_empty_facts_only_match_explicitly_unrestricted_program(self):
        for program_id in self.programs:
            with self.subTest(program=program_id):
                self.assertEqual(self.decision(program_id, {}), "MATCH" if program_id == "housing-guide" else "UNKNOWN")

    def test_additional_rules_apply_to_offline_profile_equivalents(self):
        for program_id, facts in (
            ("business-coaching", {"business": "unregistered"}),
            ("career-return", {"region": "부산", "age": "adult", "employment": "working"}),
            ("job-coaching", {"age": "adult", "employment": "working"}),
        ):
            with self.subTest(program=program_id):
                self.assertEqual(self.decision(program_id, facts), "NO_MATCH")
