from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from app.security.compliance_registry import ComplianceStatus


class SensitiveWithdrawalDisposition(str, Enum):
    PURGED = "PURGED"
    CRYPTO_ERASED = "CRYPTO_ERASED"


@dataclass(frozen=True)
class SensitiveWithdrawalEvidence:
    account_id: str
    future_processing_blocked: bool
    disposition: SensitiveWithdrawalDisposition
    purge_or_crypto_erasure_ref: str

    def __post_init__(self) -> None:
        if not self.account_id.strip():
            raise ValueError(
                "account_id must be non-empty"
            )

        if not self.future_processing_blocked:
            raise ValueError(
                "sensitive withdrawal must immediately block future processing"
            )

        if not self.purge_or_crypto_erasure_ref.strip():
            raise ValueError(
                "raw sensitive purge or crypto-erasure evidence required"
            )


class ComplianceChangeKind(str, Enum):
    NEW_FIELD = "NEW_FIELD"
    NEW_STORE = "NEW_STORE"
    NEW_VENDOR = "NEW_VENDOR"
    NEW_AI_FEATURE = "NEW_AI_FEATURE"


@dataclass(frozen=True)
class ComplianceChangeGate:
    change_id: str
    kind: ComplianceChangeKind
    registry_entry_id: str
    status: ComplianceStatus
    evidence_ref: str = ""

    def __post_init__(self) -> None:
        if not self.change_id.strip():
            raise ValueError(
                "change_id must be non-empty"
            )

        if not self.registry_entry_id.strip():
            raise ValueError(
                "new field/store/vendor/AI feature requires compliance registry entry"
            )

        if self.status in (
            ComplianceStatus.PASS,
            ComplianceStatus.NOT_APPLICABLE,
        ):
            if not self.evidence_ref.strip():
                raise ValueError(
                    "Production compliance gate terminal status requires evidence"
                )


def compliance_change_can_enter_production(
    gate: ComplianceChangeGate,
) -> bool:
    return (
        gate.status
        in (
            ComplianceStatus.PASS,
            ComplianceStatus.NOT_APPLICABLE,
        )
        and bool(gate.evidence_ref.strip())
    )


@dataclass(frozen=True)
class CPORuntimeConfiguration:
    threshold_applicability_status: ComplianceStatus
    cpo_assignment_ref: str = ""
    legal_review_ref: str = ""

    def __post_init__(self) -> None:
        if (
            self.threshold_applicability_status
            is ComplianceStatus.PENDING_CONFIGURATION
        ):
            return

        if (
            self.threshold_applicability_status
            is ComplianceStatus.STRUCTURAL_GATE_DEFINED
        ):
            return

        if (
            self.threshold_applicability_status
            is ComplianceStatus.PASS
        ):
            if not self.cpo_assignment_ref.strip():
                raise ValueError(
                    "applicable CPO configuration requires assignment evidence"
                )

        if (
            self.threshold_applicability_status
            is ComplianceStatus.NOT_APPLICABLE
        ):
            if not self.legal_review_ref.strip():
                raise ValueError(
                    "CPO NOT_APPLICABLE requires legal review evidence"
                )


def cpo_configuration_allows_production(
    config: CPORuntimeConfiguration,
) -> bool:
    if (
        config.threshold_applicability_status
        is ComplianceStatus.PASS
    ):
        return bool(config.cpo_assignment_ref.strip())

    if (
        config.threshold_applicability_status
        is ComplianceStatus.NOT_APPLICABLE
    ):
        return bool(config.legal_review_ref.strip())

    return False


class MedicalDataRecordKind(str, Enum):
    GENERAL_WELLNESS = "GENERAL_WELLNESS"
    USER_REPORTED_SYMPTOM_SUMMARY = "USER_REPORTED_SYMPTOM_SUMMARY"
    RAW_MEDICAL_DIAGNOSIS_RECORD = "RAW_MEDICAL_DIAGNOSIS_RECORD"


def validate_profile_medical_persistence(
    record_kind: MedicalDataRecordKind,
    persistent: bool,
) -> None:
    if (
        record_kind
        is MedicalDataRecordKind.RAW_MEDICAL_DIAGNOSIS_RECORD
        and persistent
    ):
        raise ValueError(
            "raw medical diagnosis records are prohibited from persistent profile storage"
        )
