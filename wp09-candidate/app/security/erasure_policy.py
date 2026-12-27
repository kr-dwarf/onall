from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Iterable, Tuple


class ErasureDependencyKind(str, Enum):
    STORE = "STORE"
    PROCESSOR = "PROCESSOR"


class ErasureRevalidationState(str, Enum):
    REVALIDATION_REQUIRED = "REVALIDATION_REQUIRED"


@dataclass(frozen=True, order=True)
class ErasurePolicyDependency:
    kind: ErasureDependencyKind
    dependency_id: str

    def __post_init__(self) -> None:
        if not self.dependency_id.strip():
            raise ValueError("dependency_id must be non-empty")


@dataclass(frozen=True)
class ErasurePolicy:
    version: str
    dependencies: Tuple[ErasurePolicyDependency, ...] = ()

    def __post_init__(self) -> None:
        if not self.version.strip():
            raise ValueError("erasure policy version must be non-empty")

        if len(self.dependencies) != len(set(self.dependencies)):
            raise ValueError("duplicate erasure policy dependency")


@dataclass(frozen=True)
class ErasureRevalidationRequirement:
    case_id: str
    prior_policy_version: str
    current_policy_version: str
    dependency: ErasurePolicyDependency
    state: ErasureRevalidationState = (
        ErasureRevalidationState.REVALIDATION_REQUIRED
    )

    def __post_init__(self) -> None:
        if not self.case_id.strip():
            raise ValueError("case_id must be non-empty")
        if not self.prior_policy_version.strip():
            raise ValueError("prior_policy_version must be non-empty")
        if not self.current_policy_version.strip():
            raise ValueError("current_policy_version must be non-empty")
        if self.prior_policy_version == self.current_policy_version:
            raise ValueError("revalidation requires a new policy version")


def newly_discovered_dependencies(
    previous: ErasurePolicy,
    current: ErasurePolicy,
) -> Tuple[ErasurePolicyDependency, ...]:
    previous_set = set(previous.dependencies)
    current_set = set(current.dependencies)

    if previous.version == current.version:
        if previous_set != current_set:
            raise ValueError(
                "same erasure policy version cannot change dependencies"
            )
        return ()

    added = current_set - previous_set
    return tuple(
        sorted(
            added,
            key=lambda item: (item.kind.value, item.dependency_id),
        )
    )


def require_revalidation(
    *,
    case_id: str,
    previous: ErasurePolicy,
    current: ErasurePolicy,
    impacted_dependencies: Iterable[ErasurePolicyDependency],
) -> Tuple[ErasureRevalidationRequirement, ...]:
    discovered = set(
        newly_discovered_dependencies(previous, current)
    )
    impacted = tuple(impacted_dependencies)

    if len(impacted) != len(set(impacted)):
        raise ValueError("duplicate impacted dependency")

    unknown = [item for item in impacted if item not in discovered]
    if unknown:
        raise ValueError(
            "revalidation impact must reference newly discovered dependency"
        )

    return tuple(
        ErasureRevalidationRequirement(
            case_id=case_id,
            prior_policy_version=previous.version,
            current_policy_version=current.version,
            dependency=item,
        )
        for item in impacted
    )
