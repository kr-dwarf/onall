from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from app.eligibility.source_extraction import (
    ExtractionSnapshotRef,
)
from app.eligibility.unified_contract import (
    SourceSnapshotRef,
)


def _nonempty(name, value):
    if not isinstance(value, str):
        raise TypeError(
            "{} must be a string".format(name)
        )

    if not value.strip():
        raise ValueError(
            "{} must be non-empty".format(name)
        )


@dataclass(frozen=True)
class ExtractionProvenance:
    extraction_snapshot: ExtractionSnapshotRef
    source_content_hash: str
    location_mapping_ref: str
    status: str
    uncertain: bool
    uncertainty_evidence_ref: Optional[str] = None

    def __post_init__(self):
        if not isinstance(
            self.extraction_snapshot,
            ExtractionSnapshotRef,
        ):
            raise TypeError(
                "extraction_snapshot must be "
                "ExtractionSnapshotRef"
            )

        _nonempty(
            "source_content_hash",
            self.source_content_hash,
        )
        _nonempty(
            "location_mapping_ref",
            self.location_mapping_ref,
        )
        _nonempty(
            "status",
            self.status,
        )

        if not isinstance(
            self.uncertain,
            bool,
        ):
            raise TypeError(
                "uncertain must be a boolean"
            )

        if (
            self.source_content_hash
            != self.extraction_snapshot
            .source_snapshot
            .content_hash
        ):
            raise ValueError(
                "extraction provenance content hash "
                "must match original source snapshot"
            )

        if self.uncertain:
            if self.uncertainty_evidence_ref is None:
                raise ValueError(
                    "uncertain extraction requires "
                    "uncertainty evidence"
                )

            _nonempty(
                "uncertainty_evidence_ref",
                self.uncertainty_evidence_ref,
            )
        elif self.uncertainty_evidence_ref is not None:
            raise ValueError(
                "non-uncertain extraction must not carry "
                "uncertainty evidence"
            )

    @property
    def blocks_auto_activation(self):
        return self.uncertain


@dataclass(frozen=True)
class SourceSnapshotChangeAssessment:
    source_locator_ref: str
    previous_snapshot: SourceSnapshotRef
    current_snapshot: SourceSnapshotRef
    meaningful_change: bool
    impact_analysis_ref: Optional[str] = None
    warning_ref: Optional[str] = None

    def __post_init__(self):
        _nonempty(
            "source_locator_ref",
            self.source_locator_ref,
        )

        if not isinstance(
            self.previous_snapshot,
            SourceSnapshotRef,
        ):
            raise TypeError(
                "previous_snapshot must be SourceSnapshotRef"
            )

        if not isinstance(
            self.current_snapshot,
            SourceSnapshotRef,
        ):
            raise TypeError(
                "current_snapshot must be SourceSnapshotRef"
            )

        if (
            self.previous_snapshot.source_id
            != self.current_snapshot.source_id
        ):
            raise ValueError(
                "snapshot change assessment requires "
                "the same source identity"
            )

        if not isinstance(
            self.meaningful_change,
            bool,
        ):
            raise TypeError(
                "meaningful_change must be a boolean"
            )

        if (
            self.content_changed
            and self.previous_snapshot.snapshot_id
            == self.current_snapshot.snapshot_id
        ):
            raise ValueError(
                "content hash change requires a new "
                "immutable snapshot"
            )

        if self.meaningful_change:
            if not self.content_changed:
                raise ValueError(
                    "meaningful change requires changed "
                    "content hash"
                )

            if self.impact_analysis_ref is None:
                raise ValueError(
                    "meaningful change requires "
                    "impact analysis"
                )

            if self.warning_ref is None:
                raise ValueError(
                    "meaningful change requires warning"
                )

        if self.impact_analysis_ref is not None:
            _nonempty(
                "impact_analysis_ref",
                self.impact_analysis_ref,
            )

        if self.warning_ref is not None:
            _nonempty(
                "warning_ref",
                self.warning_ref,
            )

    @property
    def content_changed(self):
        return (
            self.previous_snapshot.content_hash
            != self.current_snapshot.content_hash
        )
