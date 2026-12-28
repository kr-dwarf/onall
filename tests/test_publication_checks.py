from dataclasses import replace
import json
import unittest

from test_assessment import assess, load_catalog
from assessment import fingerprint
from app.eligibility.publication_gate import (
    PublicationChannel, PublicationCheckKind as Kind, PublicationGateRequest, evaluate_publication_gate,
)
from app.eligibility.unified_contract import EligibilityDecision
from app.security.evidence_controls import GateStatus
from publication_checks import PublicationEvidence, decision_check, publication_checks


class PublicationEvidenceTests(unittest.TestCase):
    def setUp(self):
        catalog = load_catalog()
        self.program = next(program for program in catalog["programs"] if program["id"] == "idea-mentoring")
        facts = {"region": "서울", "business": "unregistered"}
        result, _, basis = assess(self.program, "personal-seoul", facts)
        self.evidence = PublicationEvidence(
            self.program, "personal-seoul", result.decision, result.evaluated_rule_ids,
            {key: {"value": value, "source": "synthetic-seed-v1"} for key, value in facts.items()},
            fingerprint(catalog), fingerprint(catalog), fingerprint(basis), json.dumps(basis),
        )

    def gate(self, evidence):
        return evaluate_publication_gate(PublicationGateRequest(
            PublicationChannel.WORKSPACE, "test-policy", publication_checks(evidence),
        ))

    def test_complete_evidence_passes_every_check(self):
        checks = publication_checks(self.evidence)
        self.assertEqual({check.kind for check in checks}, set(Kind))
        self.assertTrue(all(item.status is GateStatus.PASS for item in checks))
        self.assertTrue(self.gate(self.evidence).passed)

    def test_missing_and_conflicting_evidence_blocks_every_check(self):
        cases = (
            (Kind.DECISION, {"decision": None}, {"decision": EligibilityDecision.NO_MATCH}),
            (Kind.EVALUATION_TRACE, {"evaluated_rules": None}, {"evaluated_rules": ("region",)}),
            (Kind.FACT_RESOLUTION_TRACE, {"records": {"region": {"value": "서울"}}},
             {"records": {**self.evidence.records, "region": {"value": "부산", "source": "synthetic-seed-v1"}}}),
            (Kind.PROVENANCE, {"program": {**self.program, "rule_source": None}},
             {"program": {**self.program, "rule_source": {"rule_version": "invalid", "basis": "synthetic"}}}),
            (Kind.DEPENDENCY_SNAPSHOT, {"current_snapshot": None}, {"current_snapshot": fingerprint("different")}),
            (Kind.INTEGRITY_HASH, {"stored_basis": None}, {"stored_basis": "{}"}),
        )
        for kind, absent, conflict in cases:
            for status, change in ((GateStatus.UNKNOWN, absent), (GateStatus.FAIL, conflict)):
                with self.subTest(check=kind, status=status):
                    evidence = replace(self.evidence, **change)
                    check = next(item for item in publication_checks(evidence) if item.kind is kind)
                    self.assertIs(check.status, status)
                    self.assertTrue(self.gate(evidence).blocked)
                    if status is GateStatus.UNKNOWN:
                        self.assertTrue(check.evidence_ref.startswith("missing:"))

    def test_decision_marks_missing_required_facts_as_unknown(self):
        region = self.evidence.records["region"]
        for records in ({}, {"region": region},
                        {"region": region, "business": {"value": ""}},
                        {"region": region, "business": {"value": "unrecognised"}}):
            with self.subTest(records=records):
                evidence = replace(self.evidence, records=records)
                check = decision_check(evidence)
                self.assertIs(check.status, GateStatus.UNKNOWN)
                self.assertEqual(check.evidence_ref, "missing:decision")
                self.assertTrue(self.gate(evidence).blocked)

        conflicting = replace(self.evidence, records={**self.evidence.records,
                                                     "business": {"value": "registered"}})
        self.assertIs(decision_check(conflicting).status, GateStatus.FAIL)

    def test_explicitly_unrestricted_program_does_not_need_profile_facts(self):
        program = next(item for item in load_catalog()["programs"] if item["id"] == "housing-guide")
        evidence = replace(self.evidence, program=program, evaluated_rules=("unrestricted-fixture",), records={})
        self.assertTrue(self.gate(evidence).passed)
