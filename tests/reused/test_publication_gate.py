import unittest

from app.eligibility.publication_gate import (
    PublicationChannel,
    PublicationCheckKind,
    PublicationGateCheck,
    PublicationGateRequest,
    evaluate_publication_gate,
)

from app.security.evidence_controls import GateStatus

def checks(
    override_kind=None,
    override_status=None,
):
    result = []

    for kind in PublicationCheckKind:
        status = GateStatus.PASS

        if kind is override_kind:
            status = override_status

        result.append(
            PublicationGateCheck(
                kind=kind,
                status=status,
                evidence_ref=(
                    "evidence-" + kind.value.lower()
                ),
            )
        )

    return tuple(result)

def request(
    channel=PublicationChannel.API,
    gate_checks=None,
):
    return PublicationGateRequest(
        channel=channel,
        policy_version="publication-policy-v1",
        checks=(
            checks()
            if gate_checks is None
            else gate_checks
        ),
    )

class PublicationGateContractTests(unittest.TestCase):

    def test_all_pass_allows_publication(self):
        result = evaluate_publication_gate(
            request()
        )

        self.assertTrue(result.passed)
        self.assertFalse(result.blocked)
        self.assertIs(
            result.status,
            GateStatus.PASS,
        )
        self.assertIsNone(result.code)
        self.assertEqual(result.reasons, ())

    def test_unknown_blocks_publication(self):
        result = evaluate_publication_gate(
            request(
                gate_checks=checks(
                    PublicationCheckKind.PROVENANCE,
                    GateStatus.UNKNOWN,
                )
            )
        )

        self.assertTrue(result.blocked)

    def test_missing_required_check_blocks(self):
        incomplete = tuple(
            check
            for check in checks()
            if (
                check.kind
                is not PublicationCheckKind.DECISION
            )
        )

        result = evaluate_publication_gate(
            request(gate_checks=incomplete)
        )

        self.assertTrue(result.blocked)
        self.assertIn(
            "MISSING_REQUIRED_CHECK:DECISION",
            result.reasons,
        )

    def test_duplicate_required_check_blocks(self):
        base = checks()
        duplicate = base + (base[0],)

        result = evaluate_publication_gate(
            request(gate_checks=duplicate)
        )

        self.assertTrue(result.blocked)
        self.assertIn(
            "DUPLICATE_REQUIRED_CHECK:DECISION",
            result.reasons,
        )
