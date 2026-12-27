from __future__ import annotations

from dataclasses import dataclass, replace
from enum import Enum
import hashlib
import json
from typing import Optional, Tuple

from app.eligibility.publication_gate import (
    PublicationChannel,
    PublicationGateResult,
)
from app.eligibility.unified_contract import (
    EligibilityDecision,
    RuleSetManifest,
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


class WorkspaceProfileContextKind(str, Enum):
    PERSONAL = "PERSONAL"
    BUSINESS = "BUSINESS"


class WorkspaceCreateDisposition(str, Enum):
    CREATED_NEW = "CREATED_NEW"
    RETURN_EXISTING = "RETURN_EXISTING"


class WorkspaceIdempotencyConflictError(RuntimeError):
    pass


@dataclass(frozen=True)
class WorkspaceIdentityKey:
    program_instance_id: str
    profile_context_kind: WorkspaceProfileContextKind
    profile_context_id: str

    def __post_init__(self):
        _nonempty(
            "program_instance_id",
            self.program_instance_id,
        )
        if not isinstance(
            self.profile_context_kind,
            WorkspaceProfileContextKind,
        ):
            raise TypeError(
                "profile_context_kind must be "
                "WorkspaceProfileContextKind"
            )
        _nonempty(
            "profile_context_id",
            self.profile_context_id,
        )


@dataclass(frozen=True)
class WorkspaceEligibilityBasis:
    created_from_eligibility_context_id: str
    current_eligibility_context_id: str
    pinned_source_snapshots: Tuple[
        SourceSnapshotRef, ...
    ]
    latest_source_snapshots: Tuple[
        SourceSnapshotRef, ...
    ]
    pinned_rule_set_manifest: RuleSetManifest

    def __post_init__(self):
        _nonempty(
            "created_from_eligibility_context_id",
            self.created_from_eligibility_context_id,
        )
        _nonempty(
            "current_eligibility_context_id",
            self.current_eligibility_context_id,
        )

        for name, values in (
            (
                "pinned_source_snapshots",
                self.pinned_source_snapshots,
            ),
            (
                "latest_source_snapshots",
                self.latest_source_snapshots,
            ),
        ):
            if not isinstance(values, tuple):
                raise TypeError(
                    "{} must be an immutable tuple".format(
                        name
                    )
                )

            identities = []

            for value in values:
                if not isinstance(
                    value,
                    SourceSnapshotRef,
                ):
                    raise TypeError(
                        "{} must contain "
                        "SourceSnapshotRef".format(name)
                    )
                identities.append(
                    (
                        value.source_id,
                        value.snapshot_id,
                    )
                )

            if len(identities) != len(
                set(identities)
            ):
                raise ValueError(
                    "{} contains duplicate source "
                    "snapshot identity".format(name)
                )

        if not isinstance(
            self.pinned_rule_set_manifest,
            RuleSetManifest,
        ):
            raise TypeError(
                "pinned_rule_set_manifest must be "
                "RuleSetManifest"
            )


@dataclass(frozen=True)
class WorkspaceState:
    workspace_id: str
    identity: WorkspaceIdentityKey
    eligibility_basis: WorkspaceEligibilityBasis

    def __post_init__(self):
        _nonempty("workspace_id", self.workspace_id)

        if not isinstance(
            self.identity,
            WorkspaceIdentityKey,
        ):
            raise TypeError(
                "identity must be WorkspaceIdentityKey"
            )

        if not isinstance(
            self.eligibility_basis,
            WorkspaceEligibilityBasis,
        ):
            raise TypeError(
                "eligibility_basis must be "
                "WorkspaceEligibilityBasis"
            )


@dataclass(frozen=True)
class WorkspaceCreateRequest:
    workspace_id: str
    idempotency_key: str
    identity: WorkspaceIdentityKey
    eligibility_decision: EligibilityDecision
    publication_gate: PublicationGateResult
    explicit_prepare_intent: bool
    eligibility_basis: WorkspaceEligibilityBasis

    def __post_init__(self):
        _nonempty("workspace_id", self.workspace_id)
        _nonempty(
            "idempotency_key",
            self.idempotency_key,
        )

        if not isinstance(
            self.identity,
            WorkspaceIdentityKey,
        ):
            raise TypeError(
                "identity must be WorkspaceIdentityKey"
            )

        if (
            self.eligibility_decision
            is not EligibilityDecision.MATCH
        ):
            raise ValueError(
                "Workspace creation requires MATCH"
            )

        if not isinstance(
            self.publication_gate,
            PublicationGateResult,
        ):
            raise TypeError(
                "publication_gate must be "
                "PublicationGateResult"
            )

        if (
            self.publication_gate.channel
            is not PublicationChannel.WORKSPACE
        ):
            raise ValueError(
                "Workspace creation requires "
                "WORKSPACE Publication Gate"
            )

        if not self.publication_gate.passed:
            raise ValueError(
                "Workspace creation requires "
                "Publication Gate PASS"
            )

        if type(self.explicit_prepare_intent) is not bool:
            raise TypeError(
                "explicit_prepare_intent must be bool"
            )

        if not self.explicit_prepare_intent:
            raise ValueError(
                "Workspace creation requires explicit "
                "prepare intent"
            )

        if not isinstance(
            self.eligibility_basis,
            WorkspaceEligibilityBasis,
        ):
            raise TypeError(
                "eligibility_basis must be "
                "WorkspaceEligibilityBasis"
            )

        basis = self.eligibility_basis

        if (
            basis.created_from_eligibility_context_id
            != basis.current_eligibility_context_id
        ):
            raise ValueError(
                "new Workspace current eligibility "
                "context must equal created context"
            )

        if (
            basis.pinned_source_snapshots
            != basis.latest_source_snapshots
        ):
            raise ValueError(
                "new Workspace latest source snapshots "
                "must equal pinned source snapshots"
            )

    def fingerprint(self):
        basis = self.eligibility_basis
        manifest = basis.pinned_rule_set_manifest

        payload = {
            "workspace_id": self.workspace_id,
            "identity": {
                "program_instance_id":
                    self.identity.program_instance_id,
                "profile_context_kind":
                    self.identity.profile_context_kind.value,
                "profile_context_id":
                    self.identity.profile_context_id,
            },
            "eligibility_context_id":
                basis.created_from_eligibility_context_id,
            "source_snapshots": [
                {
                    "source_id": item.source_id,
                    "snapshot_id": item.snapshot_id,
                    "content_hash": item.content_hash,
                }
                for item in sorted(
                    basis.pinned_source_snapshots,
                    key=lambda item: (
                        item.source_id,
                        item.snapshot_id,
                    ),
                )
            ],
            "rule_manifest": {
                "manifest_id": manifest.manifest_id,
                "version": manifest.version,
                "manifest_hash": manifest.manifest_hash,
            },
            "publication_policy_version":
                self.publication_gate.policy_version,
        }

        canonical = json.dumps(
            payload,
            sort_keys=True,
            separators=(",", ":"),
        ).encode("utf-8")

        return hashlib.sha256(canonical).hexdigest()


@dataclass(frozen=True)
class WorkspaceCreateBinding:
    idempotency_key: str
    request_fingerprint: str
    workspace: WorkspaceState

    def __post_init__(self):
        _nonempty(
            "idempotency_key",
            self.idempotency_key,
        )
        _nonempty(
            "request_fingerprint",
            self.request_fingerprint,
        )
        if not isinstance(
            self.workspace,
            WorkspaceState,
        ):
            raise TypeError(
                "workspace must be WorkspaceState"
            )


@dataclass(frozen=True)
class WorkspaceCreateResolution:
    disposition: WorkspaceCreateDisposition
    workspace: WorkspaceState


def resolve_workspace_create(
    request: WorkspaceCreateRequest,
    *,
    existing_by_identity: Optional[
        WorkspaceState
    ] = None,
    existing_by_idempotency: Optional[
        WorkspaceCreateBinding
    ] = None,
) -> WorkspaceCreateResolution:
    if not isinstance(
        request,
        WorkspaceCreateRequest,
    ):
        raise TypeError(
            "request must be WorkspaceCreateRequest"
        )

    if existing_by_idempotency is not None:
        if not isinstance(
            existing_by_idempotency,
            WorkspaceCreateBinding,
        ):
            raise TypeError(
                "existing_by_idempotency must be "
                "WorkspaceCreateBinding"
            )

        if (
            existing_by_idempotency.idempotency_key
            != request.idempotency_key
            or
            existing_by_idempotency.request_fingerprint
            != request.fingerprint()
        ):
            raise WorkspaceIdempotencyConflictError(
                "idempotency key payload mismatch"
            )

        return WorkspaceCreateResolution(
            disposition=(
                WorkspaceCreateDisposition
                .RETURN_EXISTING
            ),
            workspace=(
                existing_by_idempotency.workspace
            ),
        )

    if existing_by_identity is not None:
        if not isinstance(
            existing_by_identity,
            WorkspaceState,
        ):
            raise TypeError(
                "existing_by_identity must be "
                "WorkspaceState"
            )

        if (
            existing_by_identity.identity
            != request.identity
        ):
            raise ValueError(
                "existing workspace identity mismatch"
            )

        return WorkspaceCreateResolution(
            disposition=(
                WorkspaceCreateDisposition
                .RETURN_EXISTING
            ),
            workspace=existing_by_identity,
        )

    workspace = WorkspaceState(
        workspace_id=request.workspace_id,
        identity=request.identity,
        eligibility_basis=request.eligibility_basis,
    )

    return WorkspaceCreateResolution(
        disposition=(
            WorkspaceCreateDisposition.CREATED_NEW
        ),
        workspace=workspace,
    )


def advance_current_eligibility_basis(
    workspace: WorkspaceState,
    *,
    current_eligibility_context_id: str,
    latest_source_snapshots: Tuple[
        SourceSnapshotRef, ...
    ],
) -> WorkspaceState:
    if not isinstance(workspace, WorkspaceState):
        raise TypeError(
            "workspace must be WorkspaceState"
        )

    basis = WorkspaceEligibilityBasis(
        created_from_eligibility_context_id=(
            workspace.eligibility_basis
            .created_from_eligibility_context_id
        ),
        current_eligibility_context_id=(
            current_eligibility_context_id
        ),
        pinned_source_snapshots=(
            workspace.eligibility_basis
            .pinned_source_snapshots
        ),
        latest_source_snapshots=(
            latest_source_snapshots
        ),
        pinned_rule_set_manifest=(
            workspace.eligibility_basis
            .pinned_rule_set_manifest
        ),
    )

    return replace(
        workspace,
        eligibility_basis=basis,
    )
