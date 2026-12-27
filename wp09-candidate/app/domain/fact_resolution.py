from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Any, Dict, Iterable, Optional, Tuple

from app.domain.facts import Fact, FactState


class ResolutionStatus(str, Enum):
    RESOLVED = "RESOLVED"
    PROFILE_CONFLICT = "PROFILE_CONFLICT"
    NO_CURRENT_FACT = "NO_CURRENT_FACT"


@dataclass(frozen=True)
class Supersession:
    old_fact_id: str
    new_fact_id: str
    reason: str

    def __post_init__(self) -> None:
        if not self.old_fact_id.strip():
            raise ValueError("old_fact_id must be non-empty")
        if not self.new_fact_id.strip():
            raise ValueError("new_fact_id must be non-empty")
        if self.old_fact_id == self.new_fact_id:
            raise ValueError("fact cannot supersede itself")
        if not self.reason.strip():
            raise ValueError("supersession reason must be non-empty")


@dataclass(frozen=True)
class ResolvedFact:
    fact_key: str
    definition_version: str
    reference_period_key: Tuple[
        Optional[str],
        Optional[str],
        Optional[str],
    ]
    status: ResolutionStatus
    selected_fact_id: Optional[str]
    candidate_fact_ids: Tuple[str, ...]

    def __post_init__(self) -> None:
        if self.status is ResolutionStatus.RESOLVED:
            if self.selected_fact_id is None:
                raise ValueError(
                    "RESOLVED requires selected_fact_id"
                )
        else:
            if self.selected_fact_id is not None:
                raise ValueError(
                    "non-RESOLVED result cannot select a fact"
                )


@dataclass(frozen=True)
class ResolvedFactSet:
    context_id: str
    fact_ids: Tuple[str, ...]
    resolution_version: str

    def __post_init__(self) -> None:
        if not self.context_id.strip():
            raise ValueError("context_id must be non-empty")
        if not self.resolution_version.strip():
            raise ValueError(
                "resolution_version must be non-empty"
            )
        if len(self.fact_ids) != len(set(self.fact_ids)):
            raise ValueError(
                "resolved fact set cannot contain duplicate fact ids"
            )


def _date_key(value: Any) -> Optional[str]:
    if value is None:
        return None
    return value.isoformat()


def reference_period_key(
    fact: Fact,
) -> Tuple[Optional[str], Optional[str], Optional[str]]:
    period = fact.reference_period
    return (
        _date_key(period.start),
        _date_key(period.end),
        _date_key(period.effective_date),
    )


def semantic_resolution_key(
    fact: Fact,
) -> Tuple[
    str,
    str,
    str,
    str,
    Tuple[Optional[str], Optional[str], Optional[str]],
]:
    return (
        fact.definition.fact_key,
        fact.definition.version,
        fact.subject.subject_type,
        fact.subject.subject_id,
        reference_period_key(fact),
    )


def active_facts(
    facts: Iterable[Fact],
    supersessions: Iterable[Supersession],
) -> Tuple[Fact, ...]:
    fact_list = tuple(facts)
    by_id: Dict[str, Fact] = {}

    for fact in fact_list:
        if fact.fact_id in by_id:
            raise ValueError("duplicate fact_id")
        by_id[fact.fact_id] = fact

    superseded = set()

    for edge in supersessions:
        if edge.old_fact_id not in by_id:
            raise LookupError(
                "superseded fact does not exist"
            )
        if edge.new_fact_id not in by_id:
            raise LookupError(
                "superseding fact does not exist"
            )

        old_fact = by_id[edge.old_fact_id]
        new_fact = by_id[edge.new_fact_id]

        if semantic_resolution_key(old_fact) != semantic_resolution_key(
            new_fact
        ):
            raise ValueError(
                "supersession requires same semantic resolution key"
            )

        superseded.add(edge.old_fact_id)

    return tuple(
        fact
        for fact in fact_list
        if fact.fact_id not in superseded
    )


def resolve_fact_group(
    facts: Iterable[Fact],
) -> ResolvedFact:
    group = tuple(facts)

    if not group:
        raise ValueError(
            "resolve_fact_group requires at least one fact"
        )

    first = group[0]
    key = semantic_resolution_key(first)

    for fact in group[1:]:
        if semantic_resolution_key(fact) != key:
            raise ValueError(
                "facts with different semantics/reference periods "
                "must not be resolved in one group"
            )

    candidate_ids = tuple(
        sorted(fact.fact_id for fact in group)
    )

    value_facts = [
        fact
        for fact in group
        if fact.state is FactState.VALUE_PRESENT
    ]

    non_value_facts = [
        fact
        for fact in group
        if fact.state is not FactState.VALUE_PRESENT
    ]

    if value_facts:
        distinct_values = {
            repr(fact.value)
            for fact in value_facts
        }

        if len(distinct_values) > 1:
            return ResolvedFact(
                fact_key=first.definition.fact_key,
                definition_version=first.definition.version,
                reference_period_key=reference_period_key(first),
                status=ResolutionStatus.PROFILE_CONFLICT,
                selected_fact_id=None,
                candidate_fact_ids=candidate_ids,
            )

        if non_value_facts:
            distinct_states = {
                fact.state
                for fact in non_value_facts
            }

            if distinct_states:
                return ResolvedFact(
                    fact_key=first.definition.fact_key,
                    definition_version=first.definition.version,
                    reference_period_key=reference_period_key(first),
                    status=ResolutionStatus.PROFILE_CONFLICT,
                    selected_fact_id=None,
                    candidate_fact_ids=candidate_ids,
                )

        selected = sorted(
            value_facts,
            key=lambda fact: fact.fact_id,
        )[0]

        return ResolvedFact(
            fact_key=first.definition.fact_key,
            definition_version=first.definition.version,
            reference_period_key=reference_period_key(first),
            status=ResolutionStatus.RESOLVED,
            selected_fact_id=selected.fact_id,
            candidate_fact_ids=candidate_ids,
        )

    distinct_states = {
        fact.state
        for fact in group
    }

    if len(distinct_states) > 1:
        return ResolvedFact(
            fact_key=first.definition.fact_key,
            definition_version=first.definition.version,
            reference_period_key=reference_period_key(first),
            status=ResolutionStatus.PROFILE_CONFLICT,
            selected_fact_id=None,
            candidate_fact_ids=candidate_ids,
        )

    selected = sorted(
        group,
        key=lambda fact: fact.fact_id,
    )[0]

    return ResolvedFact(
        fact_key=first.definition.fact_key,
        definition_version=first.definition.version,
        reference_period_key=reference_period_key(first),
        status=ResolutionStatus.RESOLVED,
        selected_fact_id=selected.fact_id,
        candidate_fact_ids=candidate_ids,
    )


def pin_resolved_fact_set(
    context_id: str,
    resolved: Iterable[ResolvedFact],
    resolution_version: str,
) -> ResolvedFactSet:
    selected = []

    for result in resolved:
        if result.status is not ResolutionStatus.RESOLVED:
            raise ValueError(
                "cannot pin unresolved/conflicting fact result"
            )
        selected.append(result.selected_fact_id)

    return ResolvedFactSet(
        context_id=context_id,
        fact_ids=tuple(sorted(selected)),
        resolution_version=resolution_version,
    )
