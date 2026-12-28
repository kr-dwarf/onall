import unittest

from app.domain.evaluation_context import (
    CausalWriteConflictError,
    DependencyVersion,
    EvaluationContextSnapshot,
    PromotionStatus,
    VersionedWriteIntent,
    assert_causal_write,
    build_dependency_versions,
    check_current_promotion,
)

from app.domain.fact_resolution import ResolvedFactSet

def resolved_set():
    return ResolvedFactSet(
        context_id="profile-context-1",
        fact_ids=("fact-a", "fact-b"),
        resolution_version="resolver-v1",
    )

def evaluation_snapshot():
    return EvaluationContextSnapshot(
        evaluation_context_id="eval-context-1",
        resolved_fact_set=resolved_set(),
        dependencies=(
            DependencyVersion(
                dependency_id="fact-a",
                version="v1",
            ),
            DependencyVersion(
                dependency_id="fact-b",
                version="v7",
            ),
        ),
        context_version="ctx-v1",
    )

class EvaluationContextContractTests(unittest.TestCase):

    def test_snapshot_pins_resolved_fact_set(self):
        snapshot = evaluation_snapshot()

        self.assertEqual(
            snapshot.resolved_fact_set.fact_ids,
            ("fact-a", "fact-b"),
        )
        self.assertEqual(
            snapshot.resolved_fact_set.resolution_version,
            "resolver-v1",
        )

    def test_unchanged_dependencies_allow_current_promotion(self):
        check = check_current_promotion(
            evaluation_snapshot(),
            {
                "fact-a": "v1",
                "fact-b": "v7",
            },
        )

        self.assertEqual(
            check.status,
            PromotionStatus.CURRENT_PROMOTABLE,
        )
        self.assertTrue(check.may_promote_current)
        self.assertEqual(
            check.changed_dependency_ids,
            (),
        )

    def test_changed_relevant_dependency_blocks_current_promotion(self):
        check = check_current_promotion(
            evaluation_snapshot(),
            {
                "fact-a": "v2",
                "fact-b": "v7",
            },
        )

        self.assertEqual(
            check.status,
            PromotionStatus.HISTORICAL_ONLY,
        )
        self.assertFalse(check.may_promote_current)
        self.assertEqual(
            check.changed_dependency_ids,
            ("fact-a",),
        )

    def test_duplicate_dependency_ids_are_rejected(self):
        with self.assertRaises(ValueError):
            EvaluationContextSnapshot(
                evaluation_context_id="eval-context-1",
                resolved_fact_set=resolved_set(),
                dependencies=(
                    DependencyVersion("fact-a", "v1"),
                    DependencyVersion("fact-a", "v2"),
                ),
                context_version="ctx-v1",
            )

    def test_causal_write_accepts_matching_expected_version(self):
        intent = VersionedWriteIntent(
            resource_id="profile-1",
            expected_version="profile-v8",
            new_version="profile-v9",
        )

        assert_causal_write(
            intent,
            observed_current_version="profile-v8",
        )

    def test_causal_write_rejects_stale_expected_version(self):
        intent = VersionedWriteIntent(
            resource_id="profile-1",
            expected_version="profile-v8",
            new_version="profile-v9",
        )

        with self.assertRaises(CausalWriteConflictError):
            assert_causal_write(
                intent,
                observed_current_version="profile-v10",
            )

    def test_versioned_write_cannot_reuse_same_version(self):
        with self.assertRaises(ValueError):
            VersionedWriteIntent(
                resource_id="profile-1",
                expected_version="v1",
                new_version="v1",
            )

    def test_dependency_builder_is_deterministic(self):
        dependencies = build_dependency_versions(
            (
                DependencyVersion("fact-b", "v2"),
                DependencyVersion("fact-a", "v1"),
            )
        )

        self.assertEqual(
            tuple(d.dependency_id for d in dependencies),
            ("fact-a", "fact-b"),
        )

    def test_dependency_builder_rejects_duplicate_ids(self):
        with self.assertRaisesRegex(ValueError, "dependency ids must be unique"):
            build_dependency_versions((DependencyVersion("catalogue", "1"), DependencyVersion("catalogue", "2")))
