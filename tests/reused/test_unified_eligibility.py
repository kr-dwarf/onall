from datetime import datetime, timezone

import unittest

from app.domain.evaluation_context import (
    DependencyVersion,
    EvaluationContextSnapshot,
)

from app.domain.fact_resolution import ResolvedFactSet

from app.eligibility.unified_contract import (
    DeterministicEligibilityInput,
    RuleSetLifecycle,
    RuleSetManifest,
    RuleVersionRef,
    SourceSnapshotRef,
)

def evaluation_context(dependencies=None):
    return EvaluationContextSnapshot(
        evaluation_context_id="eval-1",
        resolved_fact_set=ResolvedFactSet(
            context_id="profile-context-1",
            fact_ids=("fact-b", "fact-a"),
            resolution_version="resolver-v1",
        ),
        dependencies=dependencies or (
            DependencyVersion("fact-b", "v2"),
            DependencyVersion("fact-a", "v1"),
        ),
        context_version="ctx-v1",
    )

def manifest(rules=None):
    return RuleSetManifest(
        manifest_id="ruleset-business-1",
        version="1",
        lifecycle=RuleSetLifecycle.ACTIVE,
        manifest_hash="ruleset-hash-1",
        rules=rules or (
            RuleVersionRef("rule-b", "2"),
            RuleVersionRef("rule-a", "1"),
        ),
    )

def binding(**overrides):
    values = {
        "evaluation_context": evaluation_context(),
        "source_snapshots": (
            SourceSnapshotRef("bizinfo", "snapshot-b", "hash-b"),
            SourceSnapshotRef("bizinfo", "snapshot-a", "hash-a"),
        ),
        "rule_set_manifest": manifest(),
        "engine_version": "eligibility-engine-v1",
        "reference_time": datetime(
            2026, 10, 3, 0, 0, tzinfo=timezone.utc
        ),
    }
    values.update(overrides)
    return DeterministicEligibilityInput(**values)

class UnifiedEligibilityContractTests(unittest.TestCase):

    def test_replay_fingerprint_is_order_independent_for_bound_sets(self):
        first = binding()
        second = binding(
            evaluation_context=evaluation_context(
                dependencies=(
                    DependencyVersion("fact-a", "v1"),
                    DependencyVersion("fact-b", "v2"),
                )
            ),
            source_snapshots=tuple(reversed(first.source_snapshots)),
            rule_set_manifest=manifest(
                rules=tuple(reversed(first.rule_set_manifest.rules))
            ),
        )

        self.assertEqual(
            first.replay_fingerprint(),
            second.replay_fingerprint(),
        )
