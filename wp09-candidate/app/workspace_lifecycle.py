from __future__ import annotations

from dataclasses import dataclass, replace
from enum import Enum
from typing import Optional, Tuple

from app.eligibility.source_change import (
    SourceSnapshotChangeAssessment,
)
from app.eligibility.unified_contract import (
    EligibilityDecision,
    SourceSnapshotRef,
)
from app.workspace import WorkspaceState


def _nonempty(name, value):
    if not isinstance(value, str):
        raise TypeError(
            "{} must be a string".format(name)
        )
    if not value.strip():
        raise ValueError(
            "{} must be non-empty".format(name)
        )


class WorkspaceLifecycle(str, Enum):
    PREPARING = "PREPARING"
    READY_TO_APPLY = "READY_TO_APPLY"
    APPLIED = "APPLIED"
    COMPLETED = "COMPLETED"


class WorkspaceDisplayState(str, Enum):
    ACTIVE = "ACTIVE"
    ARCHIVED = "ARCHIVED"


class ProgramAvailability(str, Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"
    CANCELLED = "CANCELLED"
    WITHDRAWN = "WITHDRAWN"


class WorkspaceEventKind(str, Enum):
    LIFECYCLE = "LIFECYCLE"
    LIFECYCLE_CORRECTION = "LIFECYCLE_CORRECTION"
    ELIGIBILITY_CHANGED = "ELIGIBILITY_CHANGED"
    SOURCE_CHANGED = "SOURCE_CHANGED"
    PROGRAM_AVAILABILITY_CHANGED = (
        "PROGRAM_AVAILABILITY_CHANGED"
    )
    DISPLAY_STATE_CHANGED = "DISPLAY_STATE_CHANGED"
    REOPEN_PROPOSED = "REOPEN_PROPOSED"


_ALLOWED_LIFECYCLE = {
    WorkspaceLifecycle.PREPARING: (
        WorkspaceLifecycle.READY_TO_APPLY,
    ),
    WorkspaceLifecycle.READY_TO_APPLY: (
        WorkspaceLifecycle.APPLIED,
    ),
    WorkspaceLifecycle.APPLIED: (
        WorkspaceLifecycle.COMPLETED,
    ),
    WorkspaceLifecycle.COMPLETED: (),
}


@dataclass(frozen=True)
class WorkspaceEvent:
    event_id: str
    workspace_id: str
    kind: WorkspaceEventKind
    lifecycle: Optional[WorkspaceLifecycle] = None
    user_declared: Optional[bool] = None
    corrects_event_id: Optional[str] = None
    eligibility_decision: Optional[
        EligibilityDecision
    ] = None
    current_eligibility_context_id: Optional[str] = None
    source_change: Optional[
        SourceSnapshotChangeAssessment
    ] = None
    program_availability: Optional[
        ProgramAvailability
    ] = None
    display_state: Optional[
        WorkspaceDisplayState
    ] = None
    reopened_program_instance_id: Optional[str] = None
    same_program_instance_verified: Optional[bool] = None

    def __post_init__(self):
        _nonempty("event_id", self.event_id)
        _nonempty("workspace_id", self.workspace_id)

        if not isinstance(
            self.kind,
            WorkspaceEventKind,
        ):
            raise TypeError(
                "kind must be WorkspaceEventKind"
            )

        if self.kind is WorkspaceEventKind.LIFECYCLE:
            if not isinstance(
                self.lifecycle,
                WorkspaceLifecycle,
            ):
                raise TypeError(
                    "lifecycle event requires lifecycle"
                )

            if (
                self.user_declared is not None
                and type(self.user_declared) is not bool
            ):
                raise TypeError(
                    "user_declared must be bool"
                )

            if (
                self.lifecycle
                is WorkspaceLifecycle.APPLIED
                and self.user_declared is not True
            ):
                raise ValueError(
                    "APPLIED requires explicit "
                    "user declaration"
                )

        elif (
            self.kind
            is WorkspaceEventKind.LIFECYCLE_CORRECTION
        ):
            _nonempty(
                "corrects_event_id",
                self.corrects_event_id,
            )
            if not isinstance(
                self.lifecycle,
                WorkspaceLifecycle,
            ):
                raise TypeError(
                    "correction requires lifecycle"
                )

        elif (
            self.kind
            is WorkspaceEventKind.ELIGIBILITY_CHANGED
        ):
            if not isinstance(
                self.eligibility_decision,
                EligibilityDecision,
            ):
                raise TypeError(
                    "eligibility change requires decision"
                )
            _nonempty(
                "current_eligibility_context_id",
                self.current_eligibility_context_id,
            )

        elif (
            self.kind
            is WorkspaceEventKind.SOURCE_CHANGED
        ):
            if not isinstance(
                self.source_change,
                SourceSnapshotChangeAssessment,
            ):
                raise TypeError(
                    "source change requires assessment"
                )

        elif (
            self.kind
            is WorkspaceEventKind
            .PROGRAM_AVAILABILITY_CHANGED
        ):
            if not isinstance(
                self.program_availability,
                ProgramAvailability,
            ):
                raise TypeError(
                    "availability event requires status"
                )

        elif (
            self.kind
            is WorkspaceEventKind.DISPLAY_STATE_CHANGED
        ):
            if not isinstance(
                self.display_state,
                WorkspaceDisplayState,
            ):
                raise TypeError(
                    "display event requires display state"
                )

        elif (
            self.kind
            is WorkspaceEventKind.REOPEN_PROPOSED
        ):
            _nonempty(
                "reopened_program_instance_id",
                self.reopened_program_instance_id,
            )
            if (
                type(self.same_program_instance_verified)
                is not bool
            ):
                raise TypeError(
                    "reopen proposal requires explicit "
                    "same-instance verification"
                )
            if not self.same_program_instance_verified:
                raise ValueError(
                    "reopen proposal requires same "
                    "Program Instance"
                )


@dataclass(frozen=True)
class WorkspaceMaterializedState:
    workspace: WorkspaceState
    lifecycle: WorkspaceLifecycle
    display_state: WorkspaceDisplayState
    program_availability: ProgramAvailability
    eligibility_decision: EligibilityDecision
    needs_reevaluation: bool = False

    @property
    def eligibility_dependent_action_allowed(self):
        return (
            self.eligibility_decision
            is EligibilityDecision.MATCH
            and self.program_availability
            not in (
                ProgramAvailability.CANCELLED,
                ProgramAvailability.WITHDRAWN,
            )
        )

    @property
    def new_progress_allowed(self):
        return self.program_availability not in (
            ProgramAvailability.CANCELLED,
            ProgramAvailability.WITHDRAWN,
        )


def _replace_latest_source(
    snapshots: Tuple[SourceSnapshotRef, ...],
    change: SourceSnapshotChangeAssessment,
):
    result = [
        item
        for item in snapshots
        if item.source_id
        != change.current_snapshot.source_id
    ]
    result.append(change.current_snapshot)

    return tuple(
        sorted(
            result,
            key=lambda item: (
                item.source_id,
                item.snapshot_id,
            ),
        )
    )


def fold_workspace_events(
    initial: WorkspaceMaterializedState,
    events: Tuple[WorkspaceEvent, ...],
) -> WorkspaceMaterializedState:
    if not isinstance(
        initial,
        WorkspaceMaterializedState,
    ):
        raise TypeError(
            "initial must be WorkspaceMaterializedState"
        )

    if not isinstance(events, tuple):
        raise TypeError(
            "events must be an immutable tuple"
        )

    state = initial
    seen = {}
    event_ids = []

    for event in events:
        if not isinstance(event, WorkspaceEvent):
            raise TypeError(
                "events must contain WorkspaceEvent"
            )

        if (
            event.workspace_id
            != initial.workspace.workspace_id
        ):
            raise ValueError(
                "event workspace identity mismatch"
            )

        if event.event_id in event_ids:
            raise ValueError("duplicate event_id")

        event_ids.append(event.event_id)

        if event.kind is WorkspaceEventKind.LIFECYCLE:
            if state.program_availability in (
                ProgramAvailability.CANCELLED,
                ProgramAvailability.WITHDRAWN,
            ):
                raise ValueError(
                    "cancelled or withdrawn Program "
                    "blocks new Workspace progression"
                )

            allowed = _ALLOWED_LIFECYCLE[
                state.lifecycle
            ]
            if event.lifecycle not in allowed:
                raise ValueError(
                    "non-canonical Workspace lifecycle "
                    "transition"
                )
            state = replace(
                state,
                lifecycle=event.lifecycle,
            )

        elif (
            event.kind
            is WorkspaceEventKind.LIFECYCLE_CORRECTION
        ):
            target = seen.get(
                event.corrects_event_id
            )
            if (
                target is None
                or target.kind
                is not WorkspaceEventKind.LIFECYCLE
            ):
                raise ValueError(
                    "correction must reference prior "
                    "lifecycle event"
                )
            state = replace(
                state,
                lifecycle=event.lifecycle,
            )

        elif (
            event.kind
            is WorkspaceEventKind.ELIGIBILITY_CHANGED
        ):
            basis = state.workspace.eligibility_basis
            advanced_basis = replace(
                basis,
                current_eligibility_context_id=(
                    event.current_eligibility_context_id
                ),
            )
            state = replace(
                state,
                workspace=replace(
                    state.workspace,
                    eligibility_basis=advanced_basis,
                ),
                eligibility_decision=(
                    event.eligibility_decision
                ),
            )

        elif (
            event.kind
            is WorkspaceEventKind.SOURCE_CHANGED
        ):
            change = event.source_change
            basis = state.workspace.eligibility_basis

            previous = tuple(
                item
                for item in basis.latest_source_snapshots
                if item.source_id
                == change.previous_snapshot.source_id
            )

            if (
                len(previous) != 1
                or previous[0]
                != change.previous_snapshot
            ):
                raise ValueError(
                    "source change previous snapshot "
                    "must equal current latest snapshot"
                )

            latest = _replace_latest_source(
                basis.latest_source_snapshots,
                change,
            )

            state = replace(
                state,
                workspace=replace(
                    state.workspace,
                    eligibility_basis=replace(
                        basis,
                        latest_source_snapshots=latest,
                    ),
                ),
                needs_reevaluation=(
                    state.needs_reevaluation
                    or change.meaningful_change
                ),
            )

        elif (
            event.kind
            is WorkspaceEventKind
            .PROGRAM_AVAILABILITY_CHANGED
        ):
            state = replace(
                state,
                program_availability=(
                    event.program_availability
                ),
            )

        elif (
            event.kind
            is WorkspaceEventKind.DISPLAY_STATE_CHANGED
        ):
            state = replace(
                state,
                display_state=event.display_state,
            )

        elif (
            event.kind
            is WorkspaceEventKind.REOPEN_PROPOSED
        ):
            if (
                event.reopened_program_instance_id
                != state.workspace.identity
                .program_instance_id
            ):
                raise ValueError(
                    "reopen proposal Program Instance "
                    "mismatch"
                )
            # Proposal only. No automatic lifecycle,
            # display, or availability mutation.

        seen[event.event_id] = event

    return state
