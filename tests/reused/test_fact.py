from datetime import datetime, timezone

import unittest

from app.domain.facts import (
    ConsentState,
    DataClassification,
    Fact,
    FactDefinitionRef,
    FactProvenance,
    FactSourceKind,
    FactState,
    FactSubjectRef,
    FreshnessPolicy,
    ReferencePeriod,
    RetentionPolicy,
    VerificationStatus,
)

def make_fact(**overrides):
    args = {
        "fact_id": "fact-1",
        "definition": FactDefinitionRef(
            fact_key="personal.birth_year",
            version="1"
        ),
        "subject": FactSubjectRef(
            subject_type="ACCOUNT",
            subject_id="acct-1",
            context_type="PERSONAL_PROFILE",
            context_id="profile-1",
        ),
        "state": FactState.VALUE_PRESENT,
        "value": 1990,
        "provenance": FactProvenance(
            source_kind=FactSourceKind.USER,
            source_ref="user_input",
            observed_at=datetime.now(timezone.utc),
        ),
        "reference_period": ReferencePeriod(),
        "freshness": FreshnessPolicy(policy_version="1"),
        "verification_status": VerificationStatus.USER_CONFIRMED,
        "classification": DataClassification.L1,
        "consent_state": ConsentState.NOT_REQUIRED,
        "retention_policy": RetentionPolicy(
            policy_id="profile-default-v1",
            persistent=True,
        ),
    }
    args.update(overrides)
    return Fact(**args)

class FactContractTests(unittest.TestCase):

    def test_value_present_requires_explicit_value(self):
        with self.assertRaises(ValueError):
            make_fact(
                state=FactState.VALUE_PRESENT,
                value=None,
            )

    def test_non_value_states_cannot_hide_values(self):
        for state in (
            FactState.KNOWN_NONE,
            FactState.UNKNOWN,
            FactState.NOT_APPLICABLE,
            FactState.WITHHELD_BY_USER,
            FactState.UNAVAILABLE_FROM_SOURCE,
        ):
            with self.subTest(state=state):
                with self.assertRaises(ValueError):
                    make_fact(state=state, value=False)

    def test_unknown_is_not_false_zero_or_none_semantics(self):
        fact = make_fact(
            state=FactState.UNKNOWN,
            value=None,
            retention_policy=RetentionPolicy(
                policy_id="session-v1",
                persistent=False,
            ),
        )
        self.assertFalse(fact.has_value)
        self.assertEqual(fact.state, FactState.UNKNOWN)

    def test_l3_persistence_is_prohibited(self):
        with self.assertRaises(ValueError):
            make_fact(
                classification=DataClassification.L3,
                consent_state=ConsentState.EXPLICITLY_GRANTED,
                retention_policy=RetentionPolicy(
                    policy_id="illegal-persistent-l3",
                    persistent=True,
                ),
            )

    def test_l3_session_only_is_allowed_as_domain_state(self):
        fact = make_fact(
            classification=DataClassification.L3,
            consent_state=ConsentState.SESSION_ONLY,
            retention_policy=RetentionPolicy(
                policy_id="session-only-v1",
                persistent=False,
            ),
        )
        self.assertFalse(fact.persistent_storage_allowed)

    def test_persistent_l2_requires_explicit_consent(self):
        with self.assertRaises(ValueError):
            make_fact(
                classification=DataClassification.L2,
                consent_state=ConsentState.SESSION_ONLY,
                retention_policy=RetentionPolicy(
                    policy_id="sensitive-v1",
                    persistent=True,
                ),
            )

    def test_persistent_l2_with_explicit_consent_is_allowed(self):
        fact = make_fact(
            classification=DataClassification.L2,
            consent_state=ConsentState.EXPLICITLY_GRANTED,
            retention_policy=RetentionPolicy(
                policy_id="sensitive-v1",
                persistent=True,
            ),
        )
        self.assertTrue(fact.persistent_storage_allowed)

    def test_derived_fact_requires_rule_and_source_facts(self):
        with self.assertRaises(ValueError):
            FactProvenance(
                source_kind=FactSourceKind.DERIVED,
                source_ref="derived",
                observed_at=datetime.now(timezone.utc),
            )

    def test_derived_fact_is_reproducibly_bound(self):
        p = FactProvenance(
            source_kind=FactSourceKind.DERIVED,
            source_ref="derived",
            observed_at=datetime.now(timezone.utc),
            derivation_rule_version="income-band-v1",
            source_fact_refs=("fact-income-1",),
        )
        self.assertEqual(
            p.derivation_rule_version,
            "income-band-v1",
        )
