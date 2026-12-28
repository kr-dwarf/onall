import unittest


from app.security.evidence_controls import GateStatus

from app.eligibility.publication_gate import (
    PublicationChannel,
    PublicationGateResult,
)

from app.eligibility.unified_contract import (
    EligibilityDecision,
    RuleSetLifecycle,
    RuleSetManifest,
    SourceSnapshotRef,
)

from app.workspace import (
    WorkspaceCreateBinding,
    WorkspaceCreateDisposition,
    WorkspaceCreateRequest,
    WorkspaceEligibilityBasis,
    WorkspaceIdempotencyConflictError,
    WorkspaceIdentityKey,
    WorkspaceProfileContextKind,
    resolve_workspace_create,
)

def gate(
    status=GateStatus.PASS,
    channel=PublicationChannel.WORKSPACE,
):
    return PublicationGateResult(
        channel=channel,
        policy_version="pub-v1",
        status=status,
        code=None if status is GateStatus.PASS else "BLOCK",
        reasons=() if status is GateStatus.PASS else ("blocked",),
    )

def manifest():
    return RuleSetManifest(
        manifest_id="manifest-1",
        version="v1",
        lifecycle=RuleSetLifecycle.ACTIVE,
        manifest_hash="manifest-hash-1",
        rules=(),
    )

def snapshots(version="1"):
    return (
        SourceSnapshotRef(
            source_id="source-1",
            snapshot_id="snapshot-" + version,
            content_hash="hash-" + version,
        ),
    )

def identity(
    program="program-instance-1",
    kind=WorkspaceProfileContextKind.BUSINESS,
    context="business-1",
):
    return WorkspaceIdentityKey(
        program_instance_id=program,
        profile_context_kind=kind,
        profile_context_id=context,
    )

def request(
    workspace_id="workspace-1",
    idempotency_key="idem-1",
    ident=None,
):
    basis = WorkspaceEligibilityBasis(
        created_from_eligibility_context_id="ctx-created",
        current_eligibility_context_id="ctx-created",
        pinned_source_snapshots=snapshots(),
        latest_source_snapshots=snapshots(),
        pinned_rule_set_manifest=manifest(),
    )

    return WorkspaceCreateRequest(
        workspace_id=workspace_id,
        idempotency_key=idempotency_key,
        identity=ident or identity(),
        eligibility_decision=EligibilityDecision.MATCH,
        publication_gate=gate(),
        explicit_prepare_intent=True,
        eligibility_basis=basis,
    )

class WorkspaceIdentityContractTests(unittest.TestCase):

    def test_match_explicit_intent_and_workspace_gate_create(self):
        result = resolve_workspace_create(
            request()
        )

        self.assertEqual(
            result.disposition,
            WorkspaceCreateDisposition.CREATED_NEW,
        )
        self.assertEqual(
            result.workspace.workspace_id,
            "workspace-1",
        )

    def test_idempotent_retry_returns_existing_workspace(self):
        item = request()
        first = resolve_workspace_create(
            item
        ).workspace

        binding = WorkspaceCreateBinding(
            idempotency_key=item.idempotency_key,
            request_fingerprint=item.fingerprint(),
            workspace=first,
        )

        retry = resolve_workspace_create(
            item,
            existing_by_idempotency=binding,
        )

        self.assertEqual(
            retry.disposition,
            WorkspaceCreateDisposition.RETURN_EXISTING,
        )
        self.assertEqual(
            retry.workspace,
            first,
        )

    def test_idempotency_payload_mismatch_fails_closed(self):
        item = request()
        first = resolve_workspace_create(
            item
        ).workspace

        binding = WorkspaceCreateBinding(
            idempotency_key=item.idempotency_key,
            request_fingerprint=item.fingerprint(),
            workspace=first,
        )

        changed = request(
            workspace_id="workspace-other"
        )

        with self.assertRaises(
            WorkspaceIdempotencyConflictError
        ):
            resolve_workspace_create(
                changed,
                existing_by_idempotency=binding,
            )
