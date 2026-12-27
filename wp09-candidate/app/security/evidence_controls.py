from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
import hashlib
from typing import Tuple


GENESIS_PREVIOUS_HASH = "GENESIS"


class GateStatus(str, Enum):
    PASS = "PASS"
    FAIL = "FAIL"
    UNKNOWN = "UNKNOWN"
    NOT_VERIFIABLE = "NOT_VERIFIABLE"
    NOT_RUN = "NOT_RUN"


class PatchStage(str, Enum):
    CANDIDATE = "CANDIDATE"
    TEST = "TEST"
    STAGING = "STAGING"
    EVIDENCE = "EVIDENCE"
    APPROVAL = "APPROVAL"


class LeakGateStage(str, Enum):
    DEV = "DEV"
    GIT = "GIT"
    CI = "CI"
    ARTIFACT = "ARTIFACT"
    LOG = "LOG"
    EVIDENCE = "EVIDENCE"


@dataclass(frozen=True)
class AuditEvidenceRecord:
    sequence: int
    trusted_time_epoch: int
    trusted_time_verified: bool
    event_type: str
    payload_digest: str
    previous_hash: str
    external_replication_ref: str
    record_hash: str

    def __post_init__(self) -> None:
        if self.sequence < 1:
            raise ValueError(
                "audit sequence must be positive"
            )

        if self.trusted_time_epoch < 0:
            raise ValueError(
                "trusted time must be non-negative"
            )

        if not self.event_type.strip():
            raise ValueError(
                "event_type must be non-empty"
            )

        if not self.payload_digest.strip():
            raise ValueError(
                "payload_digest must be non-empty"
            )

        if not self.previous_hash.strip():
            raise ValueError(
                "previous_hash must be non-empty"
            )

        if not self.record_hash.strip():
            raise ValueError(
                "record_hash must be non-empty"
            )


def _audit_hash(
    sequence: int,
    trusted_time_epoch: int,
    event_type: str,
    payload_digest: str,
    previous_hash: str,
) -> str:
    canonical = "|".join((
        str(sequence),
        str(trusted_time_epoch),
        event_type,
        payload_digest,
        previous_hash,
    ))

    return hashlib.sha256(
        canonical.encode("utf-8")
    ).hexdigest()


def build_audit_record(
    sequence: int,
    trusted_time_epoch: int,
    trusted_time_verified: bool,
    event_type: str,
    payload_digest: str,
    previous_hash: str,
    external_replication_ref: str,
) -> AuditEvidenceRecord:
    return AuditEvidenceRecord(
        sequence=sequence,
        trusted_time_epoch=trusted_time_epoch,
        trusted_time_verified=trusted_time_verified,
        event_type=event_type,
        payload_digest=payload_digest,
        previous_hash=previous_hash,
        external_replication_ref=external_replication_ref,
        record_hash=_audit_hash(
            sequence=sequence,
            trusted_time_epoch=trusted_time_epoch,
            event_type=event_type,
            payload_digest=payload_digest,
            previous_hash=previous_hash,
        ),
    )


def validate_audit_record_hash(
    record: AuditEvidenceRecord,
) -> None:
    expected = _audit_hash(
        sequence=record.sequence,
        trusted_time_epoch=record.trusted_time_epoch,
        event_type=record.event_type,
        payload_digest=record.payload_digest,
        previous_hash=record.previous_hash,
    )

    if record.record_hash != expected:
        raise ValueError(
            "audit evidence hash mismatch"
        )


def append_audit_evidence(
    chain: Tuple[AuditEvidenceRecord, ...],
    record: AuditEvidenceRecord,
) -> Tuple[AuditEvidenceRecord, ...]:
    validate_audit_record_hash(record)

    if not record.trusted_time_verified:
        raise ValueError(
            "audit evidence requires trusted time"
        )

    if not record.external_replication_ref.strip():
        raise ValueError(
            "audit evidence requires external trust-boundary replication"
        )

    if not chain:
        if record.sequence != 1:
            raise ValueError(
                "genesis audit sequence must be 1"
            )

        if record.previous_hash != GENESIS_PREVIOUS_HASH:
            raise ValueError(
                "genesis previous hash mismatch"
            )

        return (record,)

    previous = chain[-1]

    if record.sequence != previous.sequence + 1:
        raise ValueError(
            "audit sequence must be contiguous"
        )

    if record.previous_hash != previous.record_hash:
        raise ValueError(
            "audit previous hash mismatch"
        )

    if record.trusted_time_epoch < previous.trusted_time_epoch:
        raise ValueError(
            "trusted audit time must be monotonic"
        )

    return chain + (record,)


@dataclass(frozen=True)
class RestoreDrillEvidence:
    backup_id: str
    drill_id: str
    restored_digest_verified: bool
    erasure_ledger_reapplied: bool
    evidence_ref: str

    def __post_init__(self) -> None:
        for name, value in (
            ("backup_id", self.backup_id),
            ("drill_id", self.drill_id),
            ("evidence_ref", self.evidence_ref),
        ):
            if not value.strip():
                raise ValueError(
                    "{} must be non-empty".format(name)
                )


def validate_restore_drill(
    evidence: RestoreDrillEvidence,
) -> None:
    if not evidence.restored_digest_verified:
        raise ValueError(
            "restore drill digest verification required"
        )

    if not evidence.erasure_ledger_reapplied:
        raise ValueError(
            "restore drill must reapply erasure ledger"
        )


@dataclass(frozen=True)
class PatchProgress:
    patch_id: str
    stage: PatchStage
    evidence_ref: str = ""
    approval_ref: str = ""

    def __post_init__(self) -> None:
        if not self.patch_id.strip():
            raise ValueError(
                "patch_id must be non-empty"
            )

        if (
            self.stage in (
                PatchStage.EVIDENCE,
                PatchStage.APPROVAL,
            )
            and not self.evidence_ref.strip()
        ):
            raise ValueError(
                "patch evidence stage requires evidence_ref"
            )

        if (
            self.stage is PatchStage.APPROVAL
            and not self.approval_ref.strip()
        ):
            raise ValueError(
                "patch approval requires approval_ref"
            )


_PATCH_ORDER = (
    PatchStage.CANDIDATE,
    PatchStage.TEST,
    PatchStage.STAGING,
    PatchStage.EVIDENCE,
    PatchStage.APPROVAL,
)


def advance_patch(
    current: PatchProgress,
    next_progress: PatchProgress,
) -> PatchProgress:
    if current.patch_id != next_progress.patch_id:
        raise ValueError(
            "patch identity mismatch"
        )

    current_index = _PATCH_ORDER.index(
        current.stage
    )

    if current_index >= len(_PATCH_ORDER) - 1:
        raise ValueError(
            "approved patch is terminal"
        )

    required_next = _PATCH_ORDER[
        current_index + 1
    ]

    if next_progress.stage is not required_next:
        raise ValueError(
            "patch lifecycle order violation"
        )

    return next_progress


@dataclass(frozen=True)
class LeakGateCheck:
    stage: LeakGateStage
    status: GateStatus


@dataclass(frozen=True)
class LeakGateResult:
    status: GateStatus
    reasons: Tuple[str, ...]

    @property
    def passed(self) -> bool:
        return self.status is GateStatus.PASS


def evaluate_secret_pii_leak_gate(
    checks: Tuple[LeakGateCheck, ...],
) -> LeakGateResult:
    stages = [
        check.stage
        for check in checks
    ]

    if len(stages) != len(set(stages)):
        return LeakGateResult(
            status=GateStatus.FAIL,
            reasons=("DUPLICATE_LEAK_GATE_STAGE",),
        )

    required = set(LeakGateStage)
    supplied = set(stages)

    missing = required - supplied

    if missing:
        return LeakGateResult(
            status=GateStatus.FAIL,
            reasons=tuple(
                "MISSING_STAGE:{}".format(stage.value)
                for stage in sorted(
                    missing,
                    key=lambda item: item.value,
                )
            ),
        )

    nonpass = [
        check
        for check in checks
        if check.status is not GateStatus.PASS
    ]

    if nonpass:
        return LeakGateResult(
            status=GateStatus.FAIL,
            reasons=tuple(
                "NONPASS:{}:{}".format(
                    check.stage.value,
                    check.status.value,
                )
                for check in nonpass
            ),
        )

    return LeakGateResult(
        status=GateStatus.PASS,
        reasons=(),
    )
