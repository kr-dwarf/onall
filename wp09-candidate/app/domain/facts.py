from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from enum import Enum
from typing import Any, Mapping, Optional


class DataClassification(str, Enum):
    L0 = "L0"
    L1 = "L1"
    L2 = "L2"
    L3 = "L3"

    @property
    def persistent_storage_allowed(self) -> bool:
        return self is not DataClassification.L3


class FactState(str, Enum):
    VALUE_PRESENT = "VALUE_PRESENT"
    KNOWN_NONE = "KNOWN_NONE"
    UNKNOWN = "UNKNOWN"
    NOT_APPLICABLE = "NOT_APPLICABLE"
    WITHHELD_BY_USER = "WITHHELD_BY_USER"
    UNAVAILABLE_FROM_SOURCE = "UNAVAILABLE_FROM_SOURCE"


class FactSourceKind(str, Enum):
    USER = "USER"
    OFFICIAL_CONNECTOR = "OFFICIAL_CONNECTOR"
    DERIVED = "DERIVED"


class VerificationStatus(str, Enum):
    UNVERIFIED = "UNVERIFIED"
    USER_CONFIRMED = "USER_CONFIRMED"
    SOURCE_VERIFIED = "SOURCE_VERIFIED"
    DERIVATION_VERIFIED = "DERIVATION_VERIFIED"


class ConsentState(str, Enum):
    NOT_REQUIRED = "NOT_REQUIRED"
    SESSION_ONLY = "SESSION_ONLY"
    EXPLICITLY_GRANTED = "EXPLICITLY_GRANTED"
    WITHDRAWN = "WITHDRAWN"


@dataclass(frozen=True)
class FactDefinitionRef:
    fact_key: str
    version: str

    def __post_init__(self) -> None:
        if not self.fact_key.strip():
            raise ValueError("fact_key must be non-empty")
        if not self.version.strip():
            raise ValueError("fact definition version must be non-empty")


@dataclass(frozen=True)
class FactSubjectRef:
    subject_type: str
    subject_id: str
    context_type: str
    context_id: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.subject_type.strip():
            raise ValueError("subject_type must be non-empty")
        if not self.subject_id.strip():
            raise ValueError("subject_id must be non-empty")
        if not self.context_type.strip():
            raise ValueError("context_type must be non-empty")


@dataclass(frozen=True)
class FactProvenance:
    source_kind: FactSourceKind
    source_ref: str
    observed_at: datetime
    source_version: Optional[str] = None
    derivation_rule_version: Optional[str] = None
    source_fact_refs: tuple[str, ...] = ()

    def __post_init__(self) -> None:
        if not self.source_ref.strip():
            raise ValueError("source_ref must be non-empty")

        if self.source_kind is FactSourceKind.DERIVED:
            if not self.derivation_rule_version:
                raise ValueError(
                    "derived fact requires derivation_rule_version"
                )
            if not self.source_fact_refs:
                raise ValueError(
                    "derived fact requires source_fact_refs"
                )


@dataclass(frozen=True)
class ReferencePeriod:
    start: Optional[date] = None
    end: Optional[date] = None
    effective_date: Optional[date] = None

    def __post_init__(self) -> None:
        if self.start and self.end and self.start > self.end:
            raise ValueError("reference period start must not exceed end")


@dataclass(frozen=True)
class FreshnessPolicy:
    valid_until: Optional[datetime] = None
    policy_version: Optional[str] = None


@dataclass(frozen=True)
class RetentionPolicy:
    policy_id: str
    persistent: bool

    def __post_init__(self) -> None:
        if not self.policy_id.strip():
            raise ValueError("retention policy id must be non-empty")


@dataclass(frozen=True)
class Fact:
    fact_id: str
    definition: FactDefinitionRef
    subject: FactSubjectRef
    state: FactState
    value: Any
    provenance: FactProvenance
    reference_period: ReferencePeriod
    freshness: FreshnessPolicy
    verification_status: VerificationStatus
    classification: DataClassification
    consent_state: ConsentState
    retention_policy: RetentionPolicy
    taxonomy_version: Optional[str] = None
    metadata: Optional[Mapping[str, Any]] = None

    def __post_init__(self) -> None:
        if not self.fact_id.strip():
            raise ValueError("fact_id must be non-empty")

        if self.state is FactState.VALUE_PRESENT:
            if self.value is None:
                raise ValueError(
                    "VALUE_PRESENT requires an explicit value"
                )
        else:
            if self.value is not None:
                raise ValueError(
                    "{} must not carry a value".format(self.state.value)
                )

        if (
            self.classification is DataClassification.L3
            and self.retention_policy.persistent
        ):
            raise ValueError(
                "L3 facts must never be configured for persistent storage"
            )

        if (
            self.classification is DataClassification.L2
            and self.retention_policy.persistent
            and self.consent_state is not ConsentState.EXPLICITLY_GRANTED
        ):
            raise ValueError(
                "persistent L2 fact requires explicit consent"
            )

    @property
    def has_value(self) -> bool:
        return self.state is FactState.VALUE_PRESENT

    @property
    def persistent_storage_allowed(self) -> bool:
        if not self.classification.persistent_storage_allowed:
            return False

        if self.classification is DataClassification.L2:
            return (
                self.retention_policy.persistent
                and self.consent_state
                is ConsentState.EXPLICITLY_GRANTED
            )

        return self.retention_policy.persistent
