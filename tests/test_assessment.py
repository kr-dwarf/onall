import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
for directory in ("wp06-connected", "wp05-demo", "wp09-candidate"):
    sys.path.insert(0, str(ROOT / directory))

from assessment import assess
import catalog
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

    def test_empty_rule_values_do_not_count_as_conditions(self):
        program = {"regions": [], "ages": [], "rules": [{"fact": "business", "values": []}]}
        facts = {"business": "registered", "age": "adult"}
        self.assertEqual(assess(program, "test", facts)[0].decision.value, "UNKNOWN")
        self.assertEqual(assess({**program, "ages": ["adult"]}, "test", facts)[0].decision.value, "MATCH")

    def test_catalogue_requires_preparation_kind_and_rejects_rules_on_unrestricted_program(self):
        with tempfile.TemporaryDirectory() as directory:
            fixture = Path(directory) / "samples.js"
            for key in ("kind", "unrestricted", "empty_rule"):
                with self.subTest(key=key), patch.object(catalog, "CATALOG_PATH", fixture):
                    definition = {"version": 1, "programs": [{
                        "id": "test", "regions": ["서울"], "ages": [], "rules": [],
                        "checks": [{"text": "a", "kind": "manual", "facts": []},
                                   {"text": "b", "kind": "manual", "facts": []}],
                    }]}
                    program = definition["programs"][0]
                    if key == "kind":
                        del program["checks"][0]["kind"]
                    elif key == "unrestricted":
                        program["unrestricted"] = True
                    else:
                        program["rules"] = [{"fact": "business", "values": []}]
                        program["checks"][0].update(kind="rule", facts=["business"])
                    fixture.write_text(catalog.PREFIX + json.dumps(definition) + ";", encoding="utf-8")
                    with self.assertRaises(ValueError):
                        load_catalog()
