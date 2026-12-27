from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Optional, Tuple


class RecoveryGateResult(str, Enum):
    # P3C-009 intentionally supports only fail-closed evidence states.
    #
    # An authoritative successful Recovery Gate outcome requires a
    # separately frozen trusted verifier / authorization contract and
    # is therefore not representable in this checkpoint.
    DENY = "DENY"
    UNKNOWN = "UNKNOWN"
    NOT_VERIFIABLE = "NOT_VERIFIABLE"
    NOT_RUN = "NOT_RUN"


@dataclass(frozen=True)
class AccountRecoveryCase:
    recovery_case_id: str
    account_id: str
    request_ref: str
    audit_ref: str

    def __post_init__(self) -> None:
        required = {
            "recovery_case_id": self.recovery_case_id,
            "account_id": self.account_id,
            "request_ref": self.request_ref,
            "audit_ref": self.audit_ref,
        }

        for name, value in required.items():
            if not value.strip():
                raise ValueError(
                    "{} must be non-empty".format(name)
                )


@dataclass(frozen=True)
class RecoveryGateEvidence:
    recovery_event_id: str
    recovery_case_id: str
    sequence: int
    result: RecoveryGateResult
    evidence_ref: str
    audit_ref: str

    def __post_init__(self) -> None:
        required = {
            "recovery_event_id": self.recovery_event_id,
            "recovery_case_id": self.recovery_case_id,
            "evidence_ref": self.evidence_ref,
            "audit_ref": self.audit_ref,
        }

        for name, value in required.items():
            if not value.strip():
                raise ValueError(
                    "{} must be non-empty".format(name)
                )

        if self.sequence < 1:
            raise ValueError(
                "recovery evidence sequence must be positive"
            )


@dataclass(frozen=True)
class RecoveryGateEvidenceLog:
    recovery_case_id: str
    events: Tuple[RecoveryGateEvidence, ...] = ()

    def __post_init__(self) -> None:
        if not self.recovery_case_id.strip():
            raise ValueError(
                "recovery_case_id must be non-empty"
            )

        event_ids = [
            event.recovery_event_id
            for event in self.events
        ]

        if len(event_ids) != len(set(event_ids)):
            raise ValueError(
                "duplicate recovery_event_id"
            )

        sequences = [
            event.sequence
            for event in self.events
        ]

        if sequences != sorted(sequences):
            raise ValueError(
                "recovery evidence sequence must be monotonic"
            )

        if len(sequences) != len(set(sequences)):
            raise ValueError(
                "recovery evidence sequence must be unique"
            )

        for event in self.events:
            if event.recovery_case_id != self.recovery_case_id:
                raise ValueError(
                    "recovery evidence case mismatch"
                )

    @property
    def latest_result(
        self,
    ) -> Optional[RecoveryGateResult]:
        if not self.events:
            return None

        return self.events[-1].result
