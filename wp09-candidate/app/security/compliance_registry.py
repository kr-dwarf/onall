from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Tuple


class ComplianceStatus(str, Enum):
    STRUCTURAL_GATE_DEFINED = "STRUCTURAL_GATE_DEFINED"
    PENDING_CONFIGURATION = "PENDING_CONFIGURATION"
    PASS = "PASS"
    NOT_APPLICABLE = "NOT_APPLICABLE"
    FAIL = "FAIL"
    UNKNOWN = "UNKNOWN"
    NOT_VERIFIABLE = "NOT_VERIFIABLE"
    NOT_RUN = "NOT_RUN"


class DataRegionPosture(str, Enum):
    KOREA_FIRST = "KOREA_FIRST"
    CROSS_BORDER = "CROSS_BORDER"


@dataclass(frozen=True)
class ProcessorEntry:
    processor_id: str
    processor_name: str
    processing_purpose: str
    purpose_restricted: bool
    safeguards_ref: str
    public_disclosure_ref: str
    status: ComplianceStatus
    evidence_ref: str = ""

    def __post_init__(self) -> None:
        required = {
            "processor_id": self.processor_id,
            "processor_name": self.processor_name,
            "processing_purpose": self.processing_purpose,
            "safeguards_ref": self.safeguards_ref,
            "public_disclosure_ref": self.public_disclosure_ref,
        }

        for name, value in required.items():
            if not value.strip():
                raise ValueError(
                    "{} must be non-empty".format(name)
                )

        if not self.purpose_restricted:
            raise ValueError(
                "processor purpose restriction is required"
            )

        _validate_status_evidence(
            self.status,
            self.evidence_ref,
        )


@dataclass(frozen=True)
class ProcessorRegistry:
    entries: Tuple[ProcessorEntry, ...]

    def __post_init__(self) -> None:
        ids = [
            entry.processor_id
            for entry in self.entries
        ]

        if len(ids) != len(set(ids)):
            raise ValueError(
                "duplicate processor_id"
            )


@dataclass(frozen=True)
class CrossBorderGate:
    transfer_id: str
    posture: DataRegionPosture
    destination_country: str
    legal_basis_ref: str
    disclosure_ref: str
    safeguards_ref: str
    status: ComplianceStatus
    evidence_ref: str = ""

    def __post_init__(self) -> None:
        if not self.transfer_id.strip():
            raise ValueError(
                "transfer_id must be non-empty"
            )

        if self.posture is DataRegionPosture.KOREA_FIRST:
            if self.destination_country.strip():
                raise ValueError(
                    "Korea-first gate must not declare foreign destination"
                )
        else:
            for name, value in (
                ("destination_country", self.destination_country),
                ("legal_basis_ref", self.legal_basis_ref),
                ("disclosure_ref", self.disclosure_ref),
                ("safeguards_ref", self.safeguards_ref),
            ):
                if not value.strip():
                    raise ValueError(
                        "{} required for cross-border transfer".format(
                            name
                        )
                    )

        _validate_status_evidence(
            self.status,
            self.evidence_ref,
        )


@dataclass(frozen=True)
class RuntimeComplianceGate:
    gate_id: str
    status: ComplianceStatus
    evidence_ref: str = ""

    def __post_init__(self) -> None:
        if not self.gate_id.strip():
            raise ValueError(
                "gate_id must be non-empty"
            )

        _validate_status_evidence(
            self.status,
            self.evidence_ref,
        )


def _validate_status_evidence(
    status: ComplianceStatus,
    evidence_ref: str,
) -> None:
    if status in (
        ComplianceStatus.PASS,
        ComplianceStatus.NOT_APPLICABLE,
    ):
        if not evidence_ref.strip():
            raise ValueError(
                "runtime compliance terminal status requires evidence"
            )


def production_activation_allowed(
    gates: Tuple[RuntimeComplianceGate, ...],
) -> bool:
    if not gates:
        return False

    for gate in gates:
        if gate.status not in (
            ComplianceStatus.PASS,
            ComplianceStatus.NOT_APPLICABLE,
        ):
            return False

        if not gate.evidence_ref.strip():
            return False

    return True


def structural_gate_is_runtime_complete(
    status: ComplianceStatus,
) -> bool:
    return status in (
        ComplianceStatus.PASS,
        ComplianceStatus.NOT_APPLICABLE,
    )
