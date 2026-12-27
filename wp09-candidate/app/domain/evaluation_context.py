from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Dict, Iterable, Mapping, Tuple

from app.domain.fact_resolution import ResolvedFactSet


class PromotionStatus(str, Enum):
    CURRENT_PROMOTABLE = "CURRENT_PROMOTABLE"
    HISTORICAL_ONLY = "HISTORICAL_ONLY"


class CausalWriteConflictError(RuntimeError):
    pass


@dataclass(frozen=True)
class DependencyVersion:
    dependency_id: str
    version: str

    def __post_init__(self) -> None:
        if not self.dependency_id.strip():
            raise ValueError("dependency_id must be non-empty")
        if not self.version.strip():
            raise ValueError("dependency version must be non-empty")


@dataclass(frozen=True)
class EvaluationContextSnapshot:
    evaluation_context_id: str
    resolved_fact_set: ResolvedFactSet
    dependencies: Tuple[DependencyVersion, ...]
    context_version: str

    def __post_init__(self) -> None:
        if not self.evaluation_context_id.strip():
            raise ValueError(
                "evaluation_context_id must be non-empty"
            )

        if not self.context_version.strip():
            raise ValueError(
                "context_version must be non-empty"
            )

        ids = [
            dependency.dependency_id
            for dependency in self.dependencies
        ]

        if len(ids) != len(set(ids)):
            raise ValueError(
                "dependency ids must be unique"
            )

    def dependency_map(self) -> Dict[str, str]:
        return {
            dependency.dependency_id: dependency.version
            for dependency in self.dependencies
        }


@dataclass(frozen=True)
class PromotionCheck:
    status: PromotionStatus
    changed_dependency_ids: Tuple[str, ...]

    @property
    def may_promote_current(self) -> bool:
        return self.status is PromotionStatus.CURRENT_PROMOTABLE


@dataclass(frozen=True)
class VersionedWriteIntent:
    resource_id: str
    expected_version: str
    new_version: str

    def __post_init__(self) -> None:
        if not self.resource_id.strip():
            raise ValueError("resource_id must be non-empty")
        if not self.expected_version.strip():
            raise ValueError(
                "expected_version must be non-empty"
            )
        if not self.new_version.strip():
            raise ValueError("new_version must be non-empty")
        if self.expected_version == self.new_version:
            raise ValueError(
                "new_version must differ from expected_version"
            )


def check_current_promotion(
    snapshot: EvaluationContextSnapshot,
    current_dependency_versions: Mapping[str, str],
) -> PromotionCheck:
    changed = []

    for dependency in snapshot.dependencies:
        current_version = current_dependency_versions.get(
            dependency.dependency_id
        )

        if current_version != dependency.version:
            changed.append(dependency.dependency_id)

    if changed:
        return PromotionCheck(
            status=PromotionStatus.HISTORICAL_ONLY,
            changed_dependency_ids=tuple(sorted(changed)),
        )

    return PromotionCheck(
        status=PromotionStatus.CURRENT_PROMOTABLE,
        changed_dependency_ids=(),
    )


def assert_causal_write(
    intent: VersionedWriteIntent,
    observed_current_version: str,
) -> None:
    if not observed_current_version.strip():
        raise ValueError(
            "observed_current_version must be non-empty"
        )

    if observed_current_version != intent.expected_version:
        raise CausalWriteConflictError(
            "stale expected version; last-write-wins prohibited"
        )


def build_dependency_versions(
    dependencies: Iterable[DependencyVersion],
) -> Tuple[DependencyVersion, ...]:
    result = tuple(dependencies)

    ids = [dependency.dependency_id for dependency in result]

    if len(ids) != len(set(ids)):
        raise ValueError("dependency ids must be unique")

    return tuple(
        sorted(
            result,
            key=lambda dependency: dependency.dependency_id,
        )
    )
