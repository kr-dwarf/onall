import unittest


from app.eligibility.source_change import (
    ExtractionProvenance,
    SourceSnapshotChangeAssessment,
)

from app.eligibility.source_extraction import (
    ExtractionSnapshotRef,
)

from app.eligibility.unified_contract import (
    SourceSnapshotRef,
)

def snapshot(
    snapshot_id="snapshot-1",
    content_hash="hash-1",
    source_id="source-1",
):
    return SourceSnapshotRef(
        source_id=source_id,
        snapshot_id=snapshot_id,
        content_hash=content_hash,
    )

def extraction(source=None):
    if source is None:
        source = snapshot()

    return ExtractionSnapshotRef(
        source_snapshot=source,
        extractor_id="extractor-1",
        extractor_version="v1",
        config_hash="config-1",
        extraction_hash="extraction-1",
    )

def provenance(**overrides):
    values = {
        "extraction_snapshot": extraction(),
        "source_content_hash": "hash-1",
        "location_mapping_ref": "mapping-1",
        "status": "provider-status-v1",
        "uncertain": False,
        "uncertainty_evidence_ref": None,
    }
    values.update(overrides)
    return ExtractionProvenance(**values)

def change(**overrides):
    values = {
        "source_locator_ref": "locator-1",
        "previous_snapshot": snapshot(),
        "current_snapshot": snapshot(
            snapshot_id="snapshot-2",
            content_hash="hash-2",
        ),
        "meaningful_change": True,
        "impact_analysis_ref": "impact-1",
        "warning_ref": "warning-1",
    }
    values.update(overrides)
    return SourceSnapshotChangeAssessment(**values)

class SourceChangeContractTests(unittest.TestCase):

    def test_content_hash_must_match_original_source(self):
        with self.assertRaises(ValueError):
            provenance(
                source_content_hash="other-hash"
            )

    def test_location_mapping_is_required(self):
        with self.assertRaises(ValueError):
            provenance(
                location_mapping_ref=" "
            )

    def test_uncertain_blocks_auto_activation(self):
        item = provenance(
            uncertain=True,
            uncertainty_evidence_ref="uncertain-1",
        )

        self.assertTrue(
            item.blocks_auto_activation
        )

    def test_non_uncertain_does_not_block_on_extraction_uncertainty(self):
        self.assertFalse(
            provenance().blocks_auto_activation
        )

    def test_change_requires_same_source_identity(self):
        with self.assertRaises(ValueError):
            change(
                current_snapshot=snapshot(
                    snapshot_id="snapshot-2",
                    content_hash="hash-2",
                    source_id="source-2",
                )
            )

    def test_content_hash_change_requires_new_snapshot(self):
        with self.assertRaises(ValueError):
            change(
                current_snapshot=snapshot(
                    snapshot_id="snapshot-1",
                    content_hash="hash-2",
                )
            )

    def test_meaningful_change_requires_changed_hash(self):
        with self.assertRaises(ValueError):
            change(
                current_snapshot=snapshot(
                    snapshot_id="snapshot-2",
                    content_hash="hash-1",
                )
            )

    def test_meaningful_change_requires_impact_analysis(self):
        with self.assertRaises(ValueError):
            change(impact_analysis_ref=None)

    def test_meaningful_change_requires_warning(self):
        with self.assertRaises(ValueError):
            change(warning_ref=None)

    def test_meaningful_change_with_complete_evidence_is_accepted(self):
        assessment = change()
        self.assertTrue(assessment.content_changed)
        self.assertTrue(assessment.meaningful_change)
