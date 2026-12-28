import unittest

from app.security.compliance_registry import ComplianceStatus

from app.security.privacy_hard_gates import (
    CPORuntimeConfiguration,
    ComplianceChangeGate,
    ComplianceChangeKind,
    MedicalDataRecordKind,
    SensitiveWithdrawalDisposition,
    SensitiveWithdrawalEvidence,
    compliance_change_can_enter_production,
    cpo_configuration_allows_production,
    validate_profile_medical_persistence,
)

class PrivacyHardGatesContractTests(unittest.TestCase):

    def test_sensitive_withdrawal_blocks_future_processing(self):
        with self.assertRaises(ValueError):
            SensitiveWithdrawalEvidence(
                account_id="acct-1",
                future_processing_blocked=False,
                disposition=SensitiveWithdrawalDisposition.PURGED,
                purge_or_crypto_erasure_ref="purge-1",
            )

    def test_sensitive_withdrawal_requires_purge_or_crypto_erasure_evidence(self):
        with self.assertRaises(ValueError):
            SensitiveWithdrawalEvidence(
                account_id="acct-1",
                future_processing_blocked=True,
                disposition=SensitiveWithdrawalDisposition.CRYPTO_ERASED,
                purge_or_crypto_erasure_ref="",
            )

    def test_sensitive_withdrawal_purge_evidence_passes(self):
        item = SensitiveWithdrawalEvidence(
            account_id="acct-1",
            future_processing_blocked=True,
            disposition=SensitiveWithdrawalDisposition.PURGED,
            purge_or_crypto_erasure_ref="purge-1",
        )

        self.assertTrue(item.future_processing_blocked)

    def test_sensitive_withdrawal_crypto_erasure_evidence_passes(self):
        item = SensitiveWithdrawalEvidence(
            account_id="acct-1",
            future_processing_blocked=True,
            disposition=SensitiveWithdrawalDisposition.CRYPTO_ERASED,
            purge_or_crypto_erasure_ref="crypto-erase-1",
        )

        self.assertIs(
            item.disposition,
            SensitiveWithdrawalDisposition.CRYPTO_ERASED,
        )

    def test_pending_change_cannot_enter_production(self):
        gate = ComplianceChangeGate(
            change_id="change-1",
            kind=ComplianceChangeKind.NEW_VENDOR,
            registry_entry_id="registry-1",
            status=ComplianceStatus.PENDING_CONFIGURATION,
        )

        self.assertFalse(
            compliance_change_can_enter_production(gate)
        )

    def test_pass_change_requires_evidence(self):
        with self.assertRaises(ValueError):
            ComplianceChangeGate(
                change_id="change-1",
                kind=ComplianceChangeKind.NEW_STORE,
                registry_entry_id="registry-1",
                status=ComplianceStatus.PASS,
                evidence_ref="",
            )

    def test_pass_change_with_evidence_can_enter_production(self):
        gate = ComplianceChangeGate(
            change_id="change-1",
            kind=ComplianceChangeKind.NEW_STORE,
            registry_entry_id="registry-1",
            status=ComplianceStatus.PASS,
            evidence_ref="evidence-1",
        )

        self.assertTrue(
            compliance_change_can_enter_production(gate)
        )

    def test_cpo_may_remain_pending_configuration(self):
        config = CPORuntimeConfiguration(
            threshold_applicability_status=
                ComplianceStatus.PENDING_CONFIGURATION,
        )

        self.assertFalse(
            cpo_configuration_allows_production(config)
        )

    def test_cpo_structural_gate_is_not_runtime_complete(self):
        config = CPORuntimeConfiguration(
            threshold_applicability_status=
                ComplianceStatus.STRUCTURAL_GATE_DEFINED,
        )

        self.assertFalse(
            cpo_configuration_allows_production(config)
        )

    def test_raw_medical_diagnosis_persistence_is_prohibited(self):
        with self.assertRaises(ValueError):
            validate_profile_medical_persistence(
                MedicalDataRecordKind.RAW_MEDICAL_DIAGNOSIS_RECORD,
                persistent=True,
            )

    def test_general_wellness_persistence_is_not_raw_diagnosis_record(self):
        validate_profile_medical_persistence(
            MedicalDataRecordKind.GENERAL_WELLNESS,
            persistent=True,
        )

    def test_cpo_configuration_with_terminal_evidence_passes(self):
        for status, evidence in (
            (ComplianceStatus.PASS, {"cpo_assignment_ref": "assignment-1"}),
            (ComplianceStatus.NOT_APPLICABLE, {"legal_review_ref": "review-1"}),
        ):
            with self.subTest(status=status):
                config = CPORuntimeConfiguration(threshold_applicability_status=status, **evidence)
                self.assertTrue(cpo_configuration_allows_production(config))
                with self.assertRaises(ValueError):
                    CPORuntimeConfiguration(threshold_applicability_status=status)
