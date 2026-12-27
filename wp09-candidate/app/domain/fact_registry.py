from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Optional, Tuple

from app.domain.facts import DataClassification


class FactValueType(str, Enum):
    BOOLEAN = "BOOLEAN"
    INTEGER = "INTEGER"
    DECIMAL = "DECIMAL"
    TEXT = "TEXT"
    DATE = "DATE"
    ENUM = "ENUM"


class ReferencePeriodKind(str, Enum):
    POINT_IN_TIME = "POINT_IN_TIME"
    CALENDAR_MONTH = "CALENDAR_MONTH"
    CALENDAR_YEAR = "CALENDAR_YEAR"
    ROLLING_PERIOD = "ROLLING_PERIOD"
    EFFECTIVE_DATE = "EFFECTIVE_DATE"
    NOT_APPLICABLE = "NOT_APPLICABLE"


class AmbiguousTaxonomyMappingError(ValueError):
    pass


@dataclass(frozen=True)
class TaxonomyRef:
    taxonomy_key: str
    version: str

    def __post_init__(self) -> None:
        if not self.taxonomy_key.strip():
            raise ValueError("taxonomy_key must be non-empty")
        if not self.version.strip():
            raise ValueError("taxonomy version must be non-empty")


@dataclass(frozen=True)
class TaxonomyEntry:
    code: str
    label: str

    def __post_init__(self) -> None:
        if not self.code.strip():
            raise ValueError("taxonomy code must be non-empty")
        if not self.label.strip():
            raise ValueError("taxonomy label must be non-empty")


@dataclass(frozen=True)
class Taxonomy:
    ref: TaxonomyRef
    entries: Tuple[TaxonomyEntry, ...]

    def __post_init__(self) -> None:
        codes = [entry.code for entry in self.entries]
        if len(codes) != len(set(codes)):
            raise ValueError("duplicate taxonomy code")

    def get(self, code: str) -> TaxonomyEntry:
        matches = [e for e in self.entries if e.code == code]

        if not matches:
            raise LookupError("taxonomy code not found")

        if len(matches) != 1:
            raise ValueError("taxonomy code is not unique")

        return matches[0]


@dataclass(frozen=True)
class FactDefinition:
    fact_key: str
    version: str
    semantic_name: str
    description: str
    value_type: FactValueType
    classification: DataClassification
    reference_period_kind: ReferencePeriodKind
    inclusion_rules: Tuple[str, ...]
    exclusion_rules: Tuple[str, ...]
    unit: Optional[str] = None
    taxonomy: Optional[TaxonomyRef] = None

    def __post_init__(self) -> None:
        if not self.fact_key.strip():
            raise ValueError("fact_key must be non-empty")
        if not self.version.strip():
            raise ValueError("fact definition version must be non-empty")
        if not self.semantic_name.strip():
            raise ValueError("semantic_name must be non-empty")
        if not self.description.strip():
            raise ValueError("description must be non-empty")

        if self.value_type is FactValueType.ENUM and self.taxonomy is None:
            raise ValueError("ENUM fact requires taxonomy reference")

        if self.value_type is not FactValueType.ENUM and self.taxonomy is not None:
            raise ValueError(
                "non-ENUM fact must not carry taxonomy reference"
            )


@dataclass(frozen=True)
class FactRegistry:
    definitions: Tuple[FactDefinition, ...]

    def __post_init__(self) -> None:
        keys = [
            (definition.fact_key, definition.version)
            for definition in self.definitions
        ]

        if len(keys) != len(set(keys)):
            raise ValueError(
                "duplicate fact definition key/version"
            )

    def get(
        self,
        fact_key: str,
        version: str,
    ) -> FactDefinition:
        if not fact_key.strip():
            raise ValueError("fact_key must be explicit")
        if not version.strip():
            raise ValueError(
                "fact definition version must be explicit"
            )

        matches = [
            definition
            for definition in self.definitions
            if (
                definition.fact_key == fact_key
                and definition.version == version
            )
        ]

        if not matches:
            raise LookupError("fact definition not found")

        if len(matches) != 1:
            raise ValueError("fact definition is not unique")

        return matches[0]


@dataclass(frozen=True)
class TaxonomyMappingCandidate:
    source_code: str
    target_code: str
    rationale: str

    def __post_init__(self) -> None:
        if not self.source_code.strip():
            raise ValueError("source_code must be non-empty")
        if not self.target_code.strip():
            raise ValueError("target_code must be non-empty")
        if not self.rationale.strip():
            raise ValueError("mapping rationale must be non-empty")


def resolve_unambiguous_taxonomy_mapping(
    source_code: str,
    candidates: Tuple[TaxonomyMappingCandidate, ...],
) -> str:
    matches = [
        candidate
        for candidate in candidates
        if candidate.source_code == source_code
    ]

    if not matches:
        raise LookupError("taxonomy mapping not found")

    targets = {candidate.target_code for candidate in matches}

    if len(targets) != 1:
        raise AmbiguousTaxonomyMappingError(
            "ambiguous taxonomy mapping; automatic migration prohibited"
        )

    return next(iter(targets))
