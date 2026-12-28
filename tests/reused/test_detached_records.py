from dataclasses import FrozenInstanceError, replace
from datetime import date
from enum import Enum
import importlib
import inspect
import unittest

from app.domain import evaluation_context as context, fact_registry as taxonomy, fact_resolution as resolution
from app.domain import facts
from app.profile_service import sensitive_withdrawal_evidence as purge
from app.security import account_recovery as recovery, erasure, erasure_policy, identity_session
from app.security.identity_link import IdentityLinkAuthorization
from app.security.identity_unlink import IdentityUnlinkAuthorization
from app.security.privacy_hard_gates import SensitiveWithdrawalDisposition, SensitiveWithdrawalEvidence
from app.security.privacy_registry import ConsentDecision, ConsentPurpose, ConsentRecord
from reused.test_fact import make_fact


class DetachedRecordTests(unittest.TestCase):
    def test_recovery_records_reject_invalid_references_and_status(self):
        case = recovery.AccountRecoveryCase("case", "account", "request", "audit")
        event = recovery.RecoveryGateEvidence("event", case.recovery_case_id, 1,
                                              recovery.RecoveryGateResult.DENY, "decision", "audit")
        log = recovery.RecoveryGateEvidenceLog(case.recovery_case_id, (event,))
        self.assertIs(log.latest_result, recovery.RecoveryGateResult.DENY)
        for record, changes in ((case, {"request_ref": ""}), (event, {"sequence": 0}),
                                (log, {"events": (replace(event, recovery_case_id="other"),)})):
            with self.subTest(record=type(record).__name__), self.assertRaises(ValueError):
                replace(record, **changes)

    def test_identity_authorizations_are_account_bound(self):
        link = IdentityLinkAuthorization("link", "account", "account", "fixture", "subject", True, "reauth", True, "audit")
        unlink = IdentityUnlinkAuthorization(
            "unlink", "account", "account", "fixture", "subject", True, "reauth", True,
            True, "revocation", True, "stop", "retention", "audit",
        )
        self.assertEqual(link.external_identity, unlink.external_identity)
        with self.assertRaises(PermissionError):
            replace(link, target_account_id="other")
        with self.assertRaises(PermissionError):
            replace(unlink, collection_stop_verified=False)

    def test_withdrawal_evidence_requires_a_complete_purge_reference(self):
        withdrawal = SensitiveWithdrawalEvidence("account", True, SensitiveWithdrawalDisposition.PURGED, "fixture-receipt")
        key = b"local-test-fixture"
        pseudonym = purge.pseudonymize_sensitive_withdrawal_subject(canonical_account_identifier="account", dedicated_key=key)
        evidence = purge.build_sensitive_withdrawal_purge_evidence(
            withdrawal=withdrawal, dedicated_key=key, pseudonym_key_version="v1", audit_evidence_ref="audit",
        )
        self.assertEqual(evidence.subject_pseudonym, pseudonym)
        with self.assertRaises(ValueError):
            purge.pseudonymize_sensitive_withdrawal_subject(canonical_account_identifier="account", dedicated_key=b"")
        with self.assertRaises(ValueError):
            purge.build_sensitive_withdrawal_purge_evidence(
                withdrawal=withdrawal, dedicated_key=key, pseudonym_key_version="v1", audit_evidence_ref="",
            )
        with self.assertRaises(ValueError):
            replace(evidence, subject_pseudonym="account")

    def test_invalid_dependency_and_fact_records_are_rejected(self):
        fact = make_fact()
        dependency = context.DependencyVersion("catalog", "1")
        period = facts.ReferencePeriod(date(2026, 1, 1), date(2026, 2, 1))
        accepted = (
            (dependency, {"version": ""}),
            (fact.definition, {"version": ""}),
            (fact.subject, {"subject_id": ""}),
            (fact.provenance, {"source_ref": ""}),
            (period, {"end": date(2025, 1, 1)}),
            (fact.retention_policy, {"policy_id": ""}),
        )
        for record, changes in accepted:
            with self.subTest(record=type(record).__name__), self.assertRaises(ValueError):
                replace(record, **changes)
        freshness = facts.FreshnessPolicy(policy_version="v1")
        self.assertEqual(freshness.policy_version, "v1")
        with self.assertRaises(FrozenInstanceError):
            freshness.policy_version = "v2"

    def test_keys_keep_semantically_distinct_facts_separate(self):
        source = make_fact()
        updated = replace(source, reference_period=facts.ReferencePeriod(effective_date=date(2026, 1, 1)))
        self.assertNotEqual(resolution.reference_period_key(source), resolution.reference_period_key(updated))
        self.assertNotEqual(resolution.semantic_resolution_key(source), resolution.semantic_resolution_key(updated))
        with self.assertRaises(AttributeError):
            resolution.reference_period_key(None)
        with self.assertRaises(AttributeError):
            resolution.semantic_resolution_key(None)
        resolved = resolution.resolve_fact_group((source,))
        self.assertEqual(resolved.selected_fact_id, source.fact_id)
        with self.assertRaises(ValueError):
            replace(resolved, selected_fact_id=None)
        pinned = resolution.pin_resolved_fact_set("context", (resolved,), "v1")
        with self.assertRaises(ValueError):
            replace(pinned, fact_ids=pinned.fact_ids * 2)
        edge = resolution.Supersession("before", "after", "correction")
        with self.assertRaises(ValueError):
            replace(edge, new_fact_id=edge.old_fact_id)

    def test_taxonomy_records_reject_blank_identifiers(self):
        for record, field in (
            (taxonomy.TaxonomyRef("area", "v1"), "taxonomy_key"),
            (taxonomy.TaxonomyEntry("a", "Area A"), "code"),
            (taxonomy.TaxonomyMappingCandidate("a", "b", "fixture"), "rationale"),
        ):
            with self.subTest(record=type(record).__name__), self.assertRaises(ValueError):
                replace(record, **{field: ""})

    def test_identity_records_reject_incomplete_input(self):
        transaction = identity_session.OIDCTransaction(
            next(iter(identity_session.OIDCFlow)), "state", "nonce", "challenge", "https://example.com/callback",
        )
        identity = identity_session.ExternalIdentity("fixture", "subject")
        with self.assertRaises(ValueError):
            replace(transaction, state="")
        with self.assertRaises(ValueError):
            replace(identity, subject="")
        decisions = [identity_session.browser_storage_allowed(kind, storage)
                     for kind in identity_session.BrowserDataKind for storage in identity_session.BrowserStorageKind]
        self.assertIn(True, decisions)
        self.assertIn(False, decisions)

    def test_erasure_and_consent_records_validate_their_boundaries(self):
        case = erasure.start_erasure("case", "account", "received")
        evidence = case.evidence[0]
        dependency = erasure_policy.ErasurePolicyDependency(erasure_policy.ErasureDependencyKind.STORE, "fixture")
        consent = ConsentRecord("record", "account", next(iter(ConsentPurpose)), "v1", ConsentDecision.GRANTED, 1)
        for record, changes in ((case, {"account_id": ""}), (evidence, {"sequence": 0}),
                                (dependency, {"dependency_id": ""}), (consent, {"sequence": 0})):
            with self.subTest(record=type(record).__name__), self.assertRaises(ValueError):
                replace(record, **changes)

    def test_reused_dependency_enums_reject_unknown_members(self):
        for name in (
            "domain.evaluation_context", "domain.fact_registry", "domain.fact_resolution", "domain.facts",
            "security.account_recovery", "security.compliance_registry", "security.erasure", "security.erasure_policy",
            "security.evidence_controls", "security.identity_session", "security.privacy_hard_gates", "security.privacy_registry",
        ):
            module = importlib.import_module(f"app.{name}")
            for _, enum in inspect.getmembers(module, inspect.isclass):
                if enum.__module__ != module.__name__ or not issubclass(enum, Enum):
                    continue
                with self.subTest(module=name, enum=enum.__name__):
                    member = next(iter(enum))
                    self.assertIs(enum(member.value), member)
                    with self.assertRaises(ValueError):
                        enum("not-a-member")
