"""Adapter from the synthetic catalogue to existing ON:ALL domain services."""

import json
from hashlib import sha256
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.domain.profiles import AccountProfiles, AccountRef, pin_business_context, pin_personal_context
from app.eligibility.publication_gate import (
    PublicationChannel, PublicationCheckKind, PublicationGateCheck, PublicationGateRequest, evaluate_publication_gate,
)
from app.eligibility.rule_tree import RuleLeaf, RuleNode, RuleOperator, evaluate_rule_tree
from app.eligibility.unified_contract import EligibilityDecision, RuleSetLifecycle, RuleSetManifest, SourceSnapshotRef
from app.profile_service.repository import ProfileRepository
from app.security.evidence_controls import GateStatus
from app.workspace import (
    WorkspaceCreateBinding, WorkspaceCreateDisposition, WorkspaceCreateRequest, WorkspaceEligibilityBasis,
    WorkspaceIdentityKey, WorkspaceProfileContextKind, WorkspaceState, resolve_workspace_create,
)
from app.workspace_lifecycle import (
    ProgramAvailability, WorkspaceDisplayState, WorkspaceEvent, WorkspaceEventKind, WorkspaceLifecycle,
    WorkspaceMaterializedState, fold_workspace_events,
)
from catalog import load_catalog

CATALOG = {item["id"]: item for item in load_catalog()["programs"]}
STAGES = list(WorkspaceLifecycle)
PROFILE_FACTS = {
    "personal-seoul": {"region": "서울", "age": "young", "employment": "seeking", "business": "unregistered"},
    "business-seoul": {"region": "서울", "age": "young", "employment": "working", "business": "registered"},
    "personal-busan": {"region": "부산", "age": "adult", "employment": "seeking"},
    "business-busan": {"region": "부산", "age": "adult", "employment": "working", "business": "registered"},
}
EXTRA_FIXTURE_RULES = {
    "idea-mentoring": ("business", ["unregistered", "closed"]),
    "business-coaching": ("business", ["registered"]),
    "startup-space": ("business", ["registered"]),
    "career-return": ("employment", ["seeking"]),
    "job-coaching": ("employment", ["seeking"]),
}
RULE_LABELS = {"region": "지역", "age": "연령대", "business": "사업자등록", "employment": "구직 상태"}


def connect(**kwargs):
    return psycopg.connect(
        host="profile-db", dbname="onall_profile", user="connected_api", connect_timeout=2,
        password=Path("/run/secrets/connected_db_password").read_text(encoding="ascii").strip(),
        **kwargs,
    )


PROFILES = ProfileRepository(connect=lambda _dsn: connect(), dsn_factory=lambda: "isolated")


class Missing(LookupError):
    pass


class Conflict(ValueError):
    pass


def own_profiles(account):
    try:
        personal = PROFILES.get_personal_profile(account_id=account)
    except LookupError:
        raise Missing("profile_not_found") from None
    return AccountProfiles(AccountRef(account), personal, PROFILES.list_business_profiles(account_id=account))


def profile_projection(profiles):
    return [{"id": profiles.personal.profile_id, "label": "시연 개인 프로필", "kind": "PERSONAL"}] + [
        {"id": profile.profile_id, "label": profile.internal_label, "kind": "BUSINESS"}
        for profile in profiles.businesses
    ]


def get_program(program_id):
    if program_id not in CATALOG:
        raise Missing("program_not_found")
    return CATALOG[program_id]


def fingerprint(value):
    return sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def assess(program, profile_id, facts):
    rules = [("region", program["regions"]), ("age", program["ages"])]
    if program["id"] in EXTRA_FIXTURE_RULES:
        rules.append(EXTRA_FIXTURE_RULES[program["id"]])
    items = []
    leaves = []
    for key, allowed in rules:
        value = facts.get(key)
        if not allowed:
            items.append({"label": RULE_LABELS[key], "status": "범위 전체"})
            continue
        decision = EligibilityDecision.UNKNOWN if not value else (
            EligibilityDecision.MATCH if value in allowed else EligibilityDecision.NO_MATCH
        )
        leaves.append(RuleLeaf(key, decision))
        items.append({"label": RULE_LABELS[key], "status": decision.value})
    expression = RuleNode(RuleOperator.AND, tuple(leaves)) if leaves else RuleLeaf("unrestricted-fixture", EligibilityDecision.MATCH)
    result = evaluate_rule_tree(expression)
    basis_data = {
        "context_id": fingerprint([profile_id, facts]),
        "snapshot_hash": fingerprint(program),
        "rules_hash": fingerprint(rules),
    }
    return result, items, basis_data


def evaluate(account, program_id, profile_id):
    program = get_program(program_id)
    profiles = own_profiles(account)
    try:
        context = pin_personal_context(profiles) if profiles.personal.profile_id == profile_id else pin_business_context(profiles, profile_id)
        facts = PROFILE_FACTS[context.profile_id]
    except LookupError:
        raise Missing("profile_not_found") from None
    result, evidence, basis_data = assess(program, context.profile_id, facts)
    projection = {"mode": "isolated-fixtures", "decision": result.decision.value, "evidence": evidence}
    return program, context, result, basis_data, projection


def make_basis(data):
    snapshot = SourceSnapshotRef("synthetic-catalog", "synthetic-v1", data["snapshot_hash"])
    manifest = RuleSetManifest("connected-fixtures", "v1", RuleSetLifecycle.ACTIVE, data["rules_hash"], ())
    return WorkspaceEligibilityBasis(data["context_id"], data["context_id"], (snapshot,), (snapshot,), manifest)


def workspace_identity(program_id, profile_id, kind):
    return WorkspaceIdentityKey(program_id, WorkspaceProfileContextKind(kind), profile_id)


def from_row(row):
    record = row["basis"]
    identity = workspace_identity(row["program_id"], row["profile_id"], record["kind"])
    return WorkspaceState(str(row["id"]), identity, make_basis(record))


def create_workspace(account, program_id, profile_id, request_key):
    _, context, result, data, _ = evaluate(account, program_id, profile_id)
    if result.decision is not EligibilityDecision.MATCH:
        raise Conflict("match_required")
    data["kind"] = context.kind.value
    identity = workspace_identity(program_id, profile_id, context.kind.value)
    explicit_id = str(uuid5(NAMESPACE_URL, f"onall-connected:{account}/{program_id}/{profile_id}"))
    # Evidence here is derived only from the fixed test fixture and current rule evaluation.
    references = {
        PublicationCheckKind.DECISION: result.decision.value,
        PublicationCheckKind.EVALUATION_TRACE: fingerprint(result.evaluated_rule_ids),
        PublicationCheckKind.FACT_RESOLUTION_TRACE: data["context_id"],
        PublicationCheckKind.PROVENANCE: "synthetic-catalog-v1",
        PublicationCheckKind.DEPENDENCY_SNAPSHOT: data["snapshot_hash"],
        PublicationCheckKind.INTEGRITY_HASH: fingerprint(data),
    }
    gate = evaluate_publication_gate(PublicationGateRequest(
        PublicationChannel.WORKSPACE, "synthetic-policy-v1",
        tuple(PublicationGateCheck(kind, GateStatus.PASS, reference) for kind, reference in references.items()),
    ))
    command = WorkspaceCreateRequest(explicit_id, str(request_key), identity, result.decision, gate, True, make_basis(data))
    with connect(row_factory=dict_row) as conn:
        account_lock(conn, account)
        row = conn.execute(
            "SELECT * FROM connected.workspaces WHERE account_id=%s AND program_id=%s AND profile_id=%s",
            (account, program_id, profile_id),
        ).fetchone()
        received = conn.execute(
            """SELECT w.*, k.fingerprint FROM connected.creation_keys k JOIN connected.workspaces w ON w.id=k.workspace_id
               WHERE k.account_id=%s AND k.request_key=%s""", (account, request_key),
        ).fetchone()
        binding = WorkspaceCreateBinding(str(request_key), received["fingerprint"], from_row(received)) if received else None
        resolution = resolve_workspace_create(command, existing_by_identity=from_row(row) if row else None, existing_by_idempotency=binding)
        if resolution.disposition is WorkspaceCreateDisposition.CREATED_NEW:
            conn.execute(
                "INSERT INTO connected.workspaces (id,account_id,program_id,profile_id,basis) VALUES (%s,%s,%s,%s,%s)",
                (explicit_id, account, program_id, profile_id, Jsonb(data)),
            )
        if not received:
            conn.execute("INSERT INTO connected.creation_keys VALUES (%s,%s,%s,%s)",
                         (account, request_key, resolution.workspace.workspace_id, command.fingerprint()))
    return resolution.workspace.workspace_id


def account_lock(conn, account):
    conn.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (account,))


def list_workspaces(account):
    with connect(row_factory=dict_row) as conn:
        rows = conn.execute(
            "SELECT * FROM connected.workspaces WHERE account_id=%s ORDER BY created_at DESC, id", (account,),
        ).fetchall()
        return [project_workspace(row, read_events(conn, row["id"])) for row in rows]


def read_events(conn, workspace_id):
    return conn.execute(
        "SELECT * FROM connected.events WHERE workspace_id=%s ORDER BY sequence", (workspace_id,),
    ).fetchall()


def owned_workspace(conn, account, workspace_id):
    row = conn.execute("SELECT * FROM connected.workspaces WHERE id=%s AND account_id=%s",
                       (workspace_id, account)).fetchone()
    if row is None:
        raise Missing("workspace_not_found")
    return row


def project_workspace(row, events):
    program = get_program(row["program_id"])
    initial = WorkspaceMaterializedState(
        from_row(row), WorkspaceLifecycle.PREPARING, WorkspaceDisplayState.ACTIVE,
        ProgramAvailability.OPEN, EligibilityDecision.MATCH,
    )
    lifecycle_events = []
    checked = set()
    history = [{"label": "신청 스페이스 생성", "at": row["created_at"].isoformat()}]
    for event in events:
        value = event["event"]
        if value["type"] == "advance":
            lifecycle = WorkspaceLifecycle(value["stage"])
            lifecycle_events.append(WorkspaceEvent(str(event["request_key"]), initial.workspace.workspace_id,
                                                  WorkspaceEventKind.LIFECYCLE, lifecycle, True))
            label = f"상태 변경 · {lifecycle.value}"
        else:
            item = value["index"]
            if value["checked"]:
                checked.add(item)
            else:
                checked.discard(item)
            label = f"{'완료' if value['checked'] else '해제'} · {program['checks'][item]}"
        history.append({"label": label, "at": event["created_at"].isoformat()})
    current = fold_workspace_events(initial, tuple(lifecycle_events))
    return {
        "id": initial.workspace.workspace_id,
        "title": program["title"],
        "program_id": program["id"],
        "stage": current.lifecycle.value,
        "revision": len(events),
        "checklist": [{"text": text, "checked": index in checked} for index, text in enumerate(program["checks"])],
        "history": history,
    }


def update_workspace(account, workspace_id, request_key, expected_revision, event):
    with connect(row_factory=dict_row) as conn:
        account_lock(conn, account)
        row = owned_workspace(conn, account, workspace_id)
        events = read_events(conn, workspace_id)
        current = project_workspace(row, events)
        for existing in events:
            if existing["request_key"] == request_key:
                if existing["event"] != event:
                    raise Conflict("idempotency_key_conflict")
                return current
        if current["revision"] != expected_revision:
            raise Conflict("workspace_changed")
        stage = WorkspaceLifecycle(current["stage"])
        if event["type"] == "check":
            if event["index"] >= len(current["checklist"]) or stage not in STAGES[:2]:
                raise Conflict("checklist_change_blocked")
        else:
            if stage in STAGES[:2]:
                _, _, assessment, _, _ = evaluate(account, row["program_id"], row["profile_id"])
                if assessment.decision is not EligibilityDecision.MATCH or not all(item["checked"] for item in current["checklist"]):
                    raise Conflict("preparation_required")
        persisted = conn.execute(
            "INSERT INTO connected.events (workspace_id,sequence,request_key,event) VALUES (%s,%s,%s,%s) RETURNING *",
            (workspace_id, expected_revision + 1, request_key, Jsonb(event)),
        ).fetchone()
        try:
            return project_workspace(row, [*events, persisted])
        except ValueError:
            raise Conflict("transition_blocked") from None
