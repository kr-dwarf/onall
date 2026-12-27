from dataclasses import dataclass
from datetime import datetime
from enum import Enum
import hashlib
import json
from typing import Tuple

from app.domain.evaluation_context import EvaluationContextSnapshot


class EligibilityDecision(str, Enum):
    MATCH = "MATCH"
    NO_MATCH = "NO_MATCH"
    UNKNOWN = "UNKNOWN"


class EvaluationState(str, Enum):
    MATCH = "MATCH"
    NO_MATCH = "NO_MATCH"
    UNKNOWN = "UNKNOWN"
    NOT_APPLICABLE = "NOT_APPLICABLE"
    EVALUATION_ERROR = "EVALUATION_ERROR"


class EligibilityValidity(str, Enum):
    CURRENT = "CURRENT"
    STALE = "STALE"
    NEEDS_REEVALUATION = "NEEDS_REEVALUATION"
    INVALIDATED = "INVALIDATED"


class RuleType(str, Enum):
    EXCLUSION = "EXCLUSION"
    EXCEPTION = "EXCEPTION"
    REQUIREMENT = "REQUIREMENT"
    BONUS = "BONUS"
    PREFERENCE = "PREFERENCE"
    EVALUATION = "EVALUATION"


class RuleEvaluability(str, Enum):
    DETERMINISTIC = "DETERMINISTIC"
    EVIDENCE_REQUIRED = "EVIDENCE_REQUIRED"
    SUBJECTIVE_REVIEW = "SUBJECTIVE_REVIEW"
    UNRESOLVED_RULE = "UNRESOLVED_RULE"


class RuleSetLifecycle(str, Enum):
    DRAFT = "DRAFT"
    CANDIDATE = "CANDIDATE"
    VALIDATING = "VALIDATING"
    SHADOW = "SHADOW"
    READY = "READY"
    ACTIVE = "ACTIVE"
    RETIRED = "RETIRED"
    INVALIDATED = "INVALIDATED"


@dataclass(frozen=True)
class SourceSnapshotRef:
    source_id: str
    snapshot_id: str
    content_hash: str

    def __post_init__(self):
        if not self.source_id.strip():
            raise ValueError("source_id must be non-empty")
        if not self.snapshot_id.strip():
            raise ValueError("snapshot_id must be non-empty")
        if not self.content_hash.strip():
            raise ValueError("content_hash must be non-empty")


@dataclass(frozen=True)
class RuleVersionRef:
    rule_id: str
    version: str

    def __post_init__(self):
        if not self.rule_id.strip():
            raise ValueError("rule_id must be non-empty")
        if not self.version.strip():
            raise ValueError("rule version must be non-empty")


@dataclass(frozen=True)
class RuleSetManifest:
    manifest_id: str
    version: str
    lifecycle: RuleSetLifecycle
    manifest_hash: str
    rules: Tuple[RuleVersionRef, ...]

    def __post_init__(self):
        if not self.manifest_id.strip():
            raise ValueError("manifest_id must be non-empty")
        if not self.version.strip():
            raise ValueError("manifest version must be non-empty")
        if not isinstance(self.lifecycle, RuleSetLifecycle):
            raise TypeError(
                "lifecycle must be RuleSetLifecycle"
            )
        if not self.manifest_hash.strip():
            raise ValueError("manifest_hash must be non-empty")
        if not isinstance(self.rules, tuple):
            raise TypeError(
                "rules must be an immutable tuple"
            )

        for rule in self.rules:
            if not isinstance(rule, RuleVersionRef):
                raise TypeError(
                    "rules must contain RuleVersionRef"
                )

        rule_ids = tuple(rule.rule_id for rule in self.rules)
        if len(rule_ids) != len(set(rule_ids)):
            raise ValueError("rule set cannot contain multiple versions of one rule")


@dataclass(frozen=True)
class DeterministicEligibilityInput:
    evaluation_context: EvaluationContextSnapshot
    source_snapshots: Tuple[SourceSnapshotRef, ...]
    rule_set_manifest: RuleSetManifest
    engine_version: str
    reference_time: datetime

    def __post_init__(self):
        if not isinstance(
            self.rule_set_manifest,
            RuleSetManifest,
        ):
            raise TypeError(
                "rule_set_manifest must be RuleSetManifest"
            )

        if not self.engine_version.strip():
            raise ValueError("engine_version must be non-empty")
        if (
            self.reference_time.tzinfo is None
            or self.reference_time.utcoffset() is None
        ):
            raise ValueError("reference_time must be timezone-aware")

        source_ids = tuple(
            (item.source_id, item.snapshot_id)
            for item in self.source_snapshots
        )
        if len(source_ids) != len(set(source_ids)):
            raise ValueError("source snapshot identity must be unique")

    def replay_fingerprint(self):
        context = self.evaluation_context
        resolved = context.resolved_fact_set

        payload = {
            "evaluation_context": {
                "evaluation_context_id": context.evaluation_context_id,
                "context_version": context.context_version,
                "resolved_fact_set": {
                    "context_id": resolved.context_id,
                    "fact_ids": sorted(resolved.fact_ids),
                    "resolution_version": resolved.resolution_version,
                },
                "dependencies": [
                    {
                        "dependency_id": item.dependency_id,
                        "version": item.version,
                    }
                    for item in sorted(
                        context.dependencies,
                        key=lambda x: (x.dependency_id, x.version),
                    )
                ],
            },
            "source_snapshots": [
                {
                    "source_id": item.source_id,
                    "snapshot_id": item.snapshot_id,
                    "content_hash": item.content_hash,
                }
                for item in sorted(
                    self.source_snapshots,
                    key=lambda x: (
                        x.source_id,
                        x.snapshot_id,
                        x.content_hash,
                    ),
                )
            ],
            "rule_set_manifest": {
                "manifest_id": self.rule_set_manifest.manifest_id,
                "version": self.rule_set_manifest.version,
                "lifecycle": self.rule_set_manifest.lifecycle.value,
                "manifest_hash": self.rule_set_manifest.manifest_hash,
                "rules": [
                    {
                        "rule_id": item.rule_id,
                        "version": item.version,
                    }
                    for item in sorted(
                        self.rule_set_manifest.rules,
                        key=lambda x: (x.rule_id, x.version),
                    )
                ],
            },
            "engine_version": self.engine_version,
            "reference_time": self.reference_time.isoformat(),
        }

        encoded = json.dumps(
            payload,
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        ).encode("utf-8")

        return hashlib.sha256(encoded).hexdigest()
