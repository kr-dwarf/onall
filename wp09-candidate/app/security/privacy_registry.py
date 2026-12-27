from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Optional, Tuple

from app.domain.facts import DataClassification


class ConsentPurpose(str, Enum):
    ACCOUNT_PROCESSING = "ACCOUNT_PROCESSING"
    PROFILE_PERSISTENCE = "PROFILE_PERSISTENCE"
    WORKSPACE = "WORKSPACE"
    SENSITIVE_DATA = "SENSITIVE_DATA"
    EXTERNAL_TRANSFER = "EXTERNAL_TRANSFER"


class ConsentDecision(str, Enum):
    GRANTED = "GRANTED"
    WITHDRAWN = "WITHDRAWN"


class StoreKind(str, Enum):
    PERSISTENT = "PERSISTENT"
    CACHE = "CACHE"
    INDEX = "INDEX"
    EVENT = "EVENT"


class RetentionMode(str, Enum):
    FINITE = "FINITE"
    LEGAL_REQUIREMENT = "LEGAL_REQUIREMENT"


@dataclass(frozen=True)
class ConsentRecord:
    consent_id: str
    account_id: str
    purpose: ConsentPurpose
    consent_version: str
    decision: ConsentDecision
    sequence: int

    def __post_init__(self) -> None:
        if not self.consent_id.strip():
            raise ValueError("consent_id must be non-empty")
        if not self.account_id.strip():
            raise ValueError("account_id must be non-empty")
        if not self.consent_version.strip():
            raise ValueError(
                "consent_version must be non-empty"
            )
        if self.sequence < 1:
            raise ValueError(
                "consent sequence must be positive"
            )


@dataclass(frozen=True)
class ConsentLedger:
    records: Tuple[ConsentRecord, ...] = ()

    def __post_init__(self) -> None:
        ids = [record.consent_id for record in self.records]

        if len(ids) != len(set(ids)):
            raise ValueError("duplicate consent_id")

        sequences = [record.sequence for record in self.records]

        if sequences != sorted(sequences):
            raise ValueError(
                "consent ledger sequence must be monotonic"
            )

        if len(sequences) != len(set(sequences)):
            raise ValueError(
                "consent ledger sequence must be unique"
            )

    def active_consent(
        self,
        account_id: str,
        purpose: ConsentPurpose,
    ) -> bool:
        matches = [
            record
            for record in self.records
            if (
                record.account_id == account_id
                and record.purpose is purpose
            )
        ]

        if not matches:
            return False

        latest = max(
            matches,
            key=lambda record: record.sequence,
        )

        return latest.decision is ConsentDecision.GRANTED


def append_consent(
    ledger: ConsentLedger,
    record: ConsentRecord,
) -> ConsentLedger:
    if ledger.records:
        last_sequence = ledger.records[-1].sequence

        if record.sequence <= last_sequence:
            raise ValueError(
                "append-only consent sequence must increase"
            )

    if any(
        existing.consent_id == record.consent_id
        for existing in ledger.records
    ):
        raise ValueError("consent_id already exists")

    return ConsentLedger(
        records=ledger.records + (record,),
    )


@dataclass(frozen=True)
class DataInventoryEntry:
    resource_key: str
    store_kind: StoreKind
    purpose: str
    classification: DataClassification
    persistent: bool
    encryption_required: bool
    retention_mode: RetentionMode
    retention_policy_id: str
    deletion_handler_id: str
    verification_test_id: str
    legal_basis_or_requirement: str
    backup_behavior: str
    log_egress_allowed: bool
    ai_egress_allowed: bool
    mcp_projection_allowed: bool
    consent_purpose: Optional[ConsentPurpose]
    freshness_policy_id: str
    owner: str

    def __post_init__(self) -> None:
        required_strings = {
            "resource_key": self.resource_key,
            "purpose": self.purpose,
            "retention_policy_id": self.retention_policy_id,
            "deletion_handler_id": self.deletion_handler_id,
            "verification_test_id": self.verification_test_id,
            "legal_basis_or_requirement":
                self.legal_basis_or_requirement,
            "backup_behavior": self.backup_behavior,
            "freshness_policy_id": self.freshness_policy_id,
            "owner": self.owner,
        }

        for name, value in required_strings.items():
            if not value.strip():
                raise ValueError(
                    "{} must be non-empty".format(name)
                )

        if (
            self.classification is DataClassification.L3
            and self.persistent
        ):
            raise ValueError(
                "L3 persistent schema is prohibited"
            )

        if (
            self.classification is DataClassification.L2
            and self.persistent
            and self.consent_purpose
            is not ConsentPurpose.SENSITIVE_DATA
        ):
            raise ValueError(
                "persistent L2 inventory requires "
                "SENSITIVE_DATA consent purpose"
            )


@dataclass(frozen=True)
class InventoryRegistry:
    entries: Tuple[DataInventoryEntry, ...]

    def __post_init__(self) -> None:
        keys = [entry.resource_key for entry in self.entries]

        if len(keys) != len(set(keys)):
            raise ValueError(
                "duplicate inventory resource_key"
            )

    def get(self, resource_key: str) -> DataInventoryEntry:
        matches = [
            entry
            for entry in self.entries
            if entry.resource_key == resource_key
        ]

        if not matches:
            raise LookupError(
                "inventory resource not registered"
            )

        return matches[0]


def authorize_persistent_processing(
    entry: DataInventoryEntry,
    ledger: ConsentLedger,
    account_id: str,
) -> bool:
    if not entry.persistent:
        return True

    if entry.classification is DataClassification.L3:
        return False

    if entry.classification is DataClassification.L2:
        return ledger.active_consent(
            account_id,
            ConsentPurpose.SENSITIVE_DATA,
        )

    if entry.consent_purpose is None:
        return True

    return ledger.active_consent(
        account_id,
        entry.consent_purpose,
    )
