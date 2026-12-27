from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from app.eligibility.unified_contract import (
    SourceSnapshotRef,
)


def _require_nonempty_string(name, value):
    if not isinstance(value, str):
        raise TypeError(
            "{} must be a string".format(name)
        )

    if not value.strip():
        raise ValueError(
            "{} must be non-empty".format(name)
        )


@dataclass(frozen=True)
class ExtractionSnapshotRef:
    source_snapshot: SourceSnapshotRef
    extractor_id: str
    extractor_version: str
    config_hash: str
    extraction_hash: str

    def __post_init__(self):
        if not isinstance(
            self.source_snapshot,
            SourceSnapshotRef,
        ):
            raise TypeError(
                "source_snapshot must be SourceSnapshotRef"
            )

        _require_nonempty_string(
            "extractor_id",
            self.extractor_id,
        )
        _require_nonempty_string(
            "extractor_version",
            self.extractor_version,
        )
        _require_nonempty_string(
            "config_hash",
            self.config_hash,
        )
        _require_nonempty_string(
            "extraction_hash",
            self.extraction_hash,
        )


@dataclass(frozen=True)
class SourceCoverageContract:
    coverage_id: str
    coverage_version: str
    source_snapshot: SourceSnapshotRef
    scope: str
    authority_scope: str
    geography_scope: str
    entity_scope: str
    time_scope: str
    update_scope: str
    exclusion_scope: str
    completeness: str
    coverage_evidence_ref: str
    query_success_ref: Optional[str] = None
    evidence_of_absence_ref: Optional[str] = None

    def __post_init__(self):
        required = (
            ("coverage_id", self.coverage_id),
            (
                "coverage_version",
                self.coverage_version,
            ),
            ("scope", self.scope),
            (
                "authority_scope",
                self.authority_scope,
            ),
            (
                "geography_scope",
                self.geography_scope,
            ),
            (
                "entity_scope",
                self.entity_scope,
            ),
            ("time_scope", self.time_scope),
            (
                "update_scope",
                self.update_scope,
            ),
            (
                "exclusion_scope",
                self.exclusion_scope,
            ),
            (
                "completeness",
                self.completeness,
            ),
            (
                "coverage_evidence_ref",
                self.coverage_evidence_ref,
            ),
        )

        for name, value in required:
            _require_nonempty_string(
                name,
                value,
            )

        if not isinstance(
            self.source_snapshot,
            SourceSnapshotRef,
        ):
            raise TypeError(
                "source_snapshot must be SourceSnapshotRef"
            )

        if self.query_success_ref is not None:
            _require_nonempty_string(
                "query_success_ref",
                self.query_success_ref,
            )

        if self.evidence_of_absence_ref is not None:
            _require_nonempty_string(
                "evidence_of_absence_ref",
                self.evidence_of_absence_ref,
            )

    @property
    def query_succeeded(self):
        return self.query_success_ref is not None

    @property
    def has_evidence_of_absence(self):
        return self.evidence_of_absence_ref is not None

    @property
    def verified_none(self):
        return (
            self.query_succeeded
            and self.has_evidence_of_absence
        )


@dataclass(frozen=True)
class SourceExtractionBinding:
    source_snapshot: SourceSnapshotRef
    extraction_snapshot: ExtractionSnapshotRef
    coverage_contract: SourceCoverageContract

    def __post_init__(self):
        if not isinstance(
            self.source_snapshot,
            SourceSnapshotRef,
        ):
            raise TypeError(
                "source_snapshot must be SourceSnapshotRef"
            )

        if not isinstance(
            self.extraction_snapshot,
            ExtractionSnapshotRef,
        ):
            raise TypeError(
                "extraction_snapshot must be "
                "ExtractionSnapshotRef"
            )

        if not isinstance(
            self.coverage_contract,
            SourceCoverageContract,
        ):
            raise TypeError(
                "coverage_contract must be "
                "SourceCoverageContract"
            )

        if (
            self.extraction_snapshot.source_snapshot
            != self.source_snapshot
        ):
            raise ValueError(
                "extraction must bind the same immutable "
                "source snapshot"
            )

        if (
            self.coverage_contract.source_snapshot
            != self.source_snapshot
        ):
            raise ValueError(
                "coverage must bind the same immutable "
                "source snapshot"
            )
