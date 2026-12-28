import unittest

from app.security.compliance_registry import (
    ComplianceStatus,
    CrossBorderGate,
    DataRegionPosture,
    ProcessorEntry,
    ProcessorRegistry,
    RuntimeComplianceGate,
    production_activation_allowed,
    structural_gate_is_runtime_complete,
)

def processor(**overrides):
    values = {
        "processor_id": "processor-1",
        "processor_name": "Vendor One",
        "processing_purpose": "transactional email",
        "purpose_restricted": True,
        "safeguards_ref": "safeguards-1",
        "public_disclosure_ref": "privacy-page-1",
        "status": ComplianceStatus.PENDING_CONFIGURATION,
        "evidence_ref": "",
    }
    values.update(overrides)
    return ProcessorEntry(**values)

class ComplianceRegistryContractTests(unittest.TestCase):

    def test_processor_registry_accepts_unique_processors(self):
        registry = ProcessorRegistry(
            entries=(
                processor(),
                processor(
                    processor_id="processor-2",
                    processor_name="Vendor Two",
                ),
            )
        )

        self.assertEqual(
            len(registry.entries),
            2,
        )

    def test_duplicate_processor_is_rejected(self):
        with self.assertRaises(ValueError):
            ProcessorRegistry(
                entries=(
                    processor(),
                    processor(),
                )
            )

    def test_processor_pass_requires_evidence(self):
        with self.assertRaises(ValueError):
            processor(
                status=ComplianceStatus.PASS,
                evidence_ref="",
            )

    def test_korea_first_gate_requires_no_foreign_destination(self):
        gate = CrossBorderGate(
            transfer_id="transfer-1",
            posture=DataRegionPosture.KOREA_FIRST,
            destination_country="",
            legal_basis_ref="",
            disclosure_ref="",
            safeguards_ref="",
            status=ComplianceStatus.PENDING_CONFIGURATION,
        )

        self.assertIs(
            gate.posture,
            DataRegionPosture.KOREA_FIRST,
        )

    def test_korea_first_gate_rejects_foreign_destination(self):
        with self.assertRaises(ValueError):
            CrossBorderGate(
                transfer_id="transfer-1",
                posture=DataRegionPosture.KOREA_FIRST,
                destination_country="US",
                legal_basis_ref="",
                disclosure_ref="",
                safeguards_ref="",
                status=ComplianceStatus.PENDING_CONFIGURATION,
            )

    def test_cross_border_pass_requires_evidence(self):
        with self.assertRaises(ValueError):
            CrossBorderGate(
                transfer_id="transfer-1",
                posture=DataRegionPosture.CROSS_BORDER,
                destination_country="US",
                legal_basis_ref="basis-1",
                disclosure_ref="disclosure-1",
                safeguards_ref="safeguards-1",
                status=ComplianceStatus.PASS,
                evidence_ref="",
            )

    def test_structural_gate_defined_is_not_runtime_complete(self):
        self.assertFalse(
            structural_gate_is_runtime_complete(
                ComplianceStatus.STRUCTURAL_GATE_DEFINED
            )
        )

    def test_pass_is_runtime_complete(self):
        self.assertTrue(
            structural_gate_is_runtime_complete(
                ComplianceStatus.PASS
            )
        )

    def test_production_activation_requires_all_terminal_pass_or_na(self):
        gates = (
            RuntimeComplianceGate(
                gate_id="processor",
                status=ComplianceStatus.PASS,
                evidence_ref="processor-evidence",
            ),
            RuntimeComplianceGate(
                gate_id="cross-border",
                status=ComplianceStatus.NOT_APPLICABLE,
                evidence_ref="crossborder-na-evidence",
            ),
        )

        self.assertTrue(
            production_activation_allowed(
                gates
            )
        )

    def test_production_activation_rejects_a_pending_gate(self):
        ready = RuntimeComplianceGate("processor", ComplianceStatus.PASS, "processor-evidence")
        pending = RuntimeComplianceGate("cross-border", ComplianceStatus.PENDING_CONFIGURATION)
        self.assertFalse(production_activation_allowed((ready, pending)))
        self.assertFalse(production_activation_allowed(()))

    def test_terminal_runtime_gate_rejects_missing_evidence(self):
        for status in (ComplianceStatus.PASS, ComplianceStatus.NOT_APPLICABLE):
            with self.subTest(status=status), self.assertRaises(ValueError):
                RuntimeComplianceGate("processor", status)
