import unittest


from app.eligibility.source_extraction import (
    ExtractionSnapshotRef,
    SourceCoverageContract,
    SourceExtractionBinding,
)

from app.eligibility.unified_contract import (
    SourceSnapshotRef,
)

def source(
    source_id="bizinfo",
    snapshot_id="snapshot-1",
    content_hash="content-hash-1",
):
    return SourceSnapshotRef(
        source_id=source_id,
        snapshot_id=snapshot_id,
        content_hash=content_hash,
    )

def extraction(source_snapshot=None):
    return ExtractionSnapshotRef(
        source_snapshot=(
            source_snapshot
            if source_snapshot is not None
            else source()
        ),
        extractor_id="bizinfo-parser",
        extractor_version="parser-v1",
        config_hash="config-hash-1",
        extraction_hash="extraction-hash-1",
    )

def coverage(
    source_snapshot=None,
    query_success_ref=None,
    evidence_of_absence_ref=None,
    **overrides
):
    values = dict(
        coverage_id="coverage-1",
        coverage_version="coverage-v1",
        source_snapshot=(
            source_snapshot
            if source_snapshot is not None
            else source()
        ),
        scope="eligibility-requirements",
        authority_scope="official-authority-v1",
        geography_scope="korea-national",
        entity_scope="program-instance",
        time_scope="snapshot-effective-period",
        update_scope="provider-update-policy",
        exclusion_scope="declared-exclusions-v1",
        completeness="provider-declared-complete",
        coverage_evidence_ref="coverage-evidence-1",
        query_success_ref=query_success_ref,
        evidence_of_absence_ref=(
            evidence_of_absence_ref
        ),
    )
    values.update(overrides)
    return SourceCoverageContract(**values)

class SourceExtractionContractTests(unittest.TestCase):

    def test_extraction_is_separate_from_original_source(self):
        original = source()
        extracted = extraction(original)

        self.assertIs(
            extracted.source_snapshot,
            original,
        )
        self.assertEqual(
            extracted.extraction_hash,
            "extraction-hash-1",
        )

    def test_extraction_requires_extractor_identity(self):
        with self.assertRaises(ValueError):
            ExtractionSnapshotRef(
                source_snapshot=source(),
                extractor_id=" ",
                extractor_version="v1",
                config_hash="config-hash",
                extraction_hash="output-hash",
            )

    def test_coverage_is_versioned(self):
        self.assertEqual(
            coverage().coverage_version,
            "coverage-v1",
        )

        with self.assertRaises(ValueError):
            coverage(coverage_version=" ")

    def test_coverage_requires_explicit_scope(self):
        with self.assertRaises(ValueError):
            coverage(scope=" ")

    def test_absence_of_evidence_is_not_verified_none(self):
        item = coverage()

        self.assertFalse(
            item.has_evidence_of_absence
        )
        self.assertFalse(
            item.query_succeeded
        )
        self.assertFalse(
            item.verified_none
        )

    def test_binding_accepts_matching_source_snapshot(self):
        original = source()

        item = SourceExtractionBinding(
            source_snapshot=original,
            extraction_snapshot=extraction(
                original
            ),
            coverage_contract=coverage(
                original
            ),
        )

        self.assertIs(
            item.source_snapshot,
            original,
        )

    def test_binding_rejects_extraction_source_mismatch(self):
        original = source()
        other = source(
            snapshot_id="snapshot-2",
        )

        with self.assertRaises(ValueError):
            SourceExtractionBinding(
                source_snapshot=original,
                extraction_snapshot=extraction(
                    other
                ),
                coverage_contract=coverage(
                    original
                ),
            )

    def test_binding_rejects_coverage_source_mismatch(self):
        original = source()
        other = source(
            snapshot_id="snapshot-2",
        )

        with self.assertRaises(ValueError):
            SourceExtractionBinding(
                source_snapshot=original,
                extraction_snapshot=extraction(
                    original
                ),
                coverage_contract=coverage(
                    other
                ),
            )

    def test_binding_detects_content_hash_mismatch(self):
        original = source(
            content_hash="hash-a",
        )
        altered = source(
            content_hash="hash-b",
        )

        with self.assertRaises(ValueError):
            SourceExtractionBinding(
                source_snapshot=original,
                extraction_snapshot=extraction(
                    altered
                ),
                coverage_contract=coverage(
                    original
                ),
            )
