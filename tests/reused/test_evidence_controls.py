import unittest

from dataclasses import replace

from app.security.evidence_controls import (
    GENESIS_PREVIOUS_HASH,
    GateStatus,
    LeakGateCheck,
    LeakGateStage,
    PatchProgress,
    PatchStage,
    RestoreDrillEvidence,
    advance_patch,
    append_audit_evidence,
    build_audit_record,
    evaluate_secret_pii_leak_gate,
    validate_audit_record_hash,
    validate_restore_drill,
)

def genesis(**overrides):
    values = {
        "sequence": 1,
        "trusted_time_epoch": 1000,
        "trusted_time_verified": True,
        "event_type": "SECURITY_EVENT",
        "payload_digest": "sha256:payload-1",
        "previous_hash": GENESIS_PREVIOUS_HASH,
        "external_replication_ref": "replica-1",
    }
    values.update(overrides)
    return build_audit_record(**values)

def all_pass_leak_checks():
    return tuple(
        LeakGateCheck(
            stage=stage,
            status=GateStatus.PASS,
        )
        for stage in LeakGateStage
    )

class EvidenceControlsContractTests(unittest.TestCase):

    def test_audit_append_binds_previous_hash(self):
        first = genesis()
        chain = append_audit_evidence(
            (),
            first,
        )

        second = build_audit_record(
            sequence=2,
            trusted_time_epoch=1001,
            trusted_time_verified=True,
            event_type="AUTH_EVENT",
            payload_digest="sha256:payload-2",
            previous_hash=first.record_hash,
            external_replication_ref="replica-2",
        )

        chain = append_audit_evidence(
            chain,
            second,
        )

        self.assertEqual(
            chain[-1].previous_hash,
            chain[-2].record_hash,
        )

    def test_audit_sequence_gap_is_rejected(self):
        first = genesis()

        second = build_audit_record(
            sequence=3,
            trusted_time_epoch=1001,
            trusted_time_verified=True,
            event_type="AUTH_EVENT",
            payload_digest="sha256:payload-2",
            previous_hash=first.record_hash,
            external_replication_ref="replica-2",
        )

        with self.assertRaises(ValueError):
            append_audit_evidence(
                (first,),
                second,
            )

    def test_restore_drill_requires_digest_verification(self):
        with self.assertRaises(ValueError):
            validate_restore_drill(
                RestoreDrillEvidence(
                    backup_id="backup-1",
                    drill_id="drill-1",
                    restored_digest_verified=False,
                    erasure_ledger_reapplied=True,
                    evidence_ref="evidence-1",
                )
            )

    def test_restore_drill_requires_erasure_ledger_reapplication(self):
        with self.assertRaises(ValueError):
            validate_restore_drill(
                RestoreDrillEvidence(
                    backup_id="backup-1",
                    drill_id="drill-1",
                    restored_digest_verified=True,
                    erasure_ledger_reapplied=False,
                    evidence_ref="evidence-1",
                )
            )

    def test_patch_exact_lifecycle_passes(self):
        progress = PatchProgress(
            patch_id="patch-1",
            stage=PatchStage.CANDIDATE,
        )

        progress = advance_patch(
            progress,
            PatchProgress(
                patch_id="patch-1",
                stage=PatchStage.TEST,
            ),
        )

        progress = advance_patch(
            progress,
            PatchProgress(
                patch_id="patch-1",
                stage=PatchStage.STAGING,
            ),
        )

        progress = advance_patch(
            progress,
            PatchProgress(
                patch_id="patch-1",
                stage=PatchStage.EVIDENCE,
                evidence_ref="patch-evidence-1",
            ),
        )

        progress = advance_patch(
            progress,
            PatchProgress(
                patch_id="patch-1",
                stage=PatchStage.APPROVAL,
                evidence_ref="patch-evidence-1",
                approval_ref="approval-1",
            ),
        )

        self.assertIs(
            progress.stage,
            PatchStage.APPROVAL,
        )

    def test_patch_stage_skip_is_rejected(self):
        current = PatchProgress(
            patch_id="patch-1",
            stage=PatchStage.CANDIDATE,
        )

        with self.assertRaises(ValueError):
            advance_patch(
                current,
                PatchProgress(
                    patch_id="patch-1",
                    stage=PatchStage.STAGING,
                ),
            )

    def test_patch_evidence_stage_requires_evidence(self):
        with self.assertRaises(ValueError):
            PatchProgress(
                patch_id="patch-1",
                stage=PatchStage.EVIDENCE,
            )

    def test_patch_approval_requires_approval_reference(self):
        with self.assertRaises(ValueError):
            PatchProgress(
                patch_id="patch-1",
                stage=PatchStage.APPROVAL,
                evidence_ref="patch-evidence-1",
            )

    def test_leak_gate_checks_accept_pass_and_reject_missing_or_unknown(self):
        checks = all_pass_leak_checks()
        self.assertTrue(evaluate_secret_pii_leak_gate(checks).passed)
        self.assertFalse(evaluate_secret_pii_leak_gate(checks[1:]).passed)
        unknown = (replace(checks[0], status=GateStatus.UNKNOWN), *checks[1:])
        self.assertFalse(evaluate_secret_pii_leak_gate(unknown).passed)

    def test_validate_audit_digest_rejects_changed_records(self):
        record = genesis()
        self.assertIsNone(validate_audit_record_hash(record))
        with self.assertRaisesRegex(ValueError, "hash mismatch"):
            validate_audit_record_hash(replace(record, payload_digest="changed-fixture"))

    def test_audit_builder_rejects_an_invalid_record_sequence(self):
        with self.assertRaisesRegex(ValueError, "audit sequence must be positive"):
            genesis(sequence=0)

    def test_restore_drill_accepts_complete_evidence(self):
        evidence = RestoreDrillEvidence(
            backup_id="backup-1", drill_id="drill-1", restored_digest_verified=True,
            erasure_ledger_reapplied=True, evidence_ref="evidence-1",
        )
        self.assertIsNone(validate_restore_drill(evidence))
        with self.assertRaisesRegex(ValueError, "evidence_ref must be non-empty"):
            replace(evidence, evidence_ref="")
