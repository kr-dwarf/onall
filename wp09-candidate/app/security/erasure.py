from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Optional, Tuple


class DeletionState(str, Enum):
    DELETION_REQUESTED = "DELETION_REQUESTED"
    SERVICE_ISOLATED = "SERVICE_ISOLATED"
    PURGE_IN_PROGRESS = "PURGE_IN_PROGRESS"
    DOWNSTREAM_ERASURE_PENDING = "DOWNSTREAM_ERASURE_PENDING"
    PURGE_VERIFIED = "PURGE_VERIFIED"
    COMPLETED = "COMPLETED"
    ERASURE_PARTIAL_FAILURE = "ERASURE_PARTIAL_FAILURE"


class ExternalErasureState(str, Enum):
    NOT_REQUIRED = "NOT_REQUIRED"
    REQUESTED = "REQUESTED"
    PROCESSOR_REPORTED_DELETED = "PROCESSOR_REPORTED_DELETED"
    EXTERNAL_ERASURE_VERIFIED = "EXTERNAL_ERASURE_VERIFIED"
    FAILED = "FAILED"


_ALLOWED_TRANSITIONS = {
    DeletionState.DELETION_REQUESTED: {
        DeletionState.SERVICE_ISOLATED,
        DeletionState.ERASURE_PARTIAL_FAILURE,
    },
    DeletionState.SERVICE_ISOLATED: {
        DeletionState.PURGE_IN_PROGRESS,
        DeletionState.ERASURE_PARTIAL_FAILURE,
    },
    DeletionState.PURGE_IN_PROGRESS: {
        DeletionState.DOWNSTREAM_ERASURE_PENDING,
        DeletionState.PURGE_VERIFIED,
        DeletionState.ERASURE_PARTIAL_FAILURE,
    },
    DeletionState.DOWNSTREAM_ERASURE_PENDING: {
        DeletionState.PURGE_VERIFIED,
        DeletionState.ERASURE_PARTIAL_FAILURE,
    },
    DeletionState.PURGE_VERIFIED: {
        DeletionState.COMPLETED,
        DeletionState.ERASURE_PARTIAL_FAILURE,
    },
    DeletionState.ERASURE_PARTIAL_FAILURE: {
        DeletionState.SERVICE_ISOLATED,
        DeletionState.PURGE_IN_PROGRESS,
        DeletionState.DOWNSTREAM_ERASURE_PENDING,
        DeletionState.PURGE_VERIFIED,
    },
    DeletionState.COMPLETED: set(),
}


@dataclass(frozen=True)
class ErasureEvidence:
    sequence: int
    state: DeletionState
    evidence_ref: str

    def __post_init__(self) -> None:
        if self.sequence < 1:
            raise ValueError("erasure evidence sequence must be positive")
        if not self.evidence_ref.strip():
            raise ValueError("evidence_ref must be non-empty")


@dataclass(frozen=True)
class ExternalProcessorErasure:
    processor_id: str
    state: ExternalErasureState
    request_ref: Optional[str] = None
    processor_receipt_ref: Optional[str] = None
    verification_ref: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.processor_id.strip():
            raise ValueError("processor_id must be non-empty")

        if self.state is ExternalErasureState.REQUESTED:
            if not self.request_ref:
                raise ValueError(
                    "external erasure request requires request_ref"
                )

        if self.state is ExternalErasureState.PROCESSOR_REPORTED_DELETED:
            if not self.request_ref or not self.processor_receipt_ref:
                raise ValueError(
                    "processor deleted response requires request and receipt"
                )

        if self.state is ExternalErasureState.EXTERNAL_ERASURE_VERIFIED:
            if (
                not self.request_ref
                or not self.processor_receipt_ref
                or not self.verification_ref
            ):
                raise ValueError(
                    "external erasure verification requires request, "
                    "processor receipt, and independent verification"
                )


@dataclass(frozen=True)
class ErasureCase:
    case_id: str
    account_id: str
    state: DeletionState
    evidence: Tuple[ErasureEvidence, ...]
    backup_erasure_ledger_required: bool
    external_processors: Tuple[ExternalProcessorErasure, ...] = ()

    def __post_init__(self) -> None:
        if not self.case_id.strip():
            raise ValueError("case_id must be non-empty")
        if not self.account_id.strip():
            raise ValueError("account_id must be non-empty")

        sequences = [item.sequence for item in self.evidence]

        if sequences != sorted(sequences):
            raise ValueError(
                "erasure evidence sequence must be monotonic"
            )

        if len(sequences) != len(set(sequences)):
            raise ValueError(
                "erasure evidence sequence must be unique"
            )

        if self.evidence:
            if self.evidence[-1].state is not self.state:
                raise ValueError(
                    "case state must match latest erasure evidence"
                )

        processor_ids = [
            item.processor_id
            for item in self.external_processors
        ]

        if len(processor_ids) != len(set(processor_ids)):
            raise ValueError("duplicate external processor")


def start_erasure(
    case_id: str,
    account_id: str,
    evidence_ref: str,
    backup_erasure_ledger_required: bool = True,
) -> ErasureCase:
    evidence = ErasureEvidence(
        sequence=1,
        state=DeletionState.DELETION_REQUESTED,
        evidence_ref=evidence_ref,
    )

    return ErasureCase(
        case_id=case_id,
        account_id=account_id,
        state=DeletionState.DELETION_REQUESTED,
        evidence=(evidence,),
        backup_erasure_ledger_required=backup_erasure_ledger_required,
    )


def transition_erasure(
    case: ErasureCase,
    new_state: DeletionState,
    evidence_ref: str,
    external_processors: Optional[
        Tuple[ExternalProcessorErasure, ...]
    ] = None,
) -> ErasureCase:
    allowed = _ALLOWED_TRANSITIONS[case.state]

    if new_state not in allowed:
        raise ValueError(
            "invalid erasure state transition: {} -> {}".format(
                case.state.value,
                new_state.value,
            )
        )

    processors = (
        case.external_processors
        if external_processors is None
        else external_processors
    )

    if new_state is DeletionState.PURGE_VERIFIED:
        unverified = [
            processor.processor_id
            for processor in processors
            if processor.state not in (
                ExternalErasureState.NOT_REQUIRED,
                ExternalErasureState.EXTERNAL_ERASURE_VERIFIED,
            )
        ]

        if unverified:
            raise ValueError(
                "cannot verify purge while downstream erasure "
                "remains unverified"
            )

        if not case.backup_erasure_ledger_required:
            raise ValueError(
                "purge verification requires backup erasure ledger policy"
            )

    next_evidence = ErasureEvidence(
        sequence=len(case.evidence) + 1,
        state=new_state,
        evidence_ref=evidence_ref,
    )

    return ErasureCase(
        case_id=case.case_id,
        account_id=case.account_id,
        state=new_state,
        evidence=case.evidence + (next_evidence,),
        backup_erasure_ledger_required=(
            case.backup_erasure_ledger_required
        ),
        external_processors=processors,
    )


def deletion_completed(case: ErasureCase) -> bool:
    return case.state is DeletionState.COMPLETED
