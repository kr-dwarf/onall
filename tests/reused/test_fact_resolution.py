from datetime import date, datetime, timezone

import unittest

from app.domain.fact_resolution import (
    ResolutionStatus,
    Supersession,
    active_facts,
    pin_resolved_fact_set,
    resolve_fact_group,
)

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

def make_fact(
    fact_id,
    value=100,
    state=FactState.VALUE_PRESENT,
    source=FactSourceKind.USER,
    start=date(2026, 1, 1),
    end=date(2026, 12, 31),
):
    return Fact(
        fact_id=fact_id,
        definition=FactDefinitionRef(
            fact_key="personal.income",
            version="1",
        ),
        subject=FactSubjectRef(
            subject_type="ACCOUNT",
            subject_id="acct-1",
            context_type="PERSONAL_PROFILE",
            context_id="personal-1",
        ),
        state=state,
        value=value if state is FactState.VALUE_PRESENT else None,
        provenance=FactProvenance(
            source_kind=source,
            source_ref=source.value.lower(),
            observed_at=datetime.now(timezone.utc),
        ),
        reference_period=ReferencePeriod(
            start=start,
            end=end,
        ),
        freshness=FreshnessPolicy(
            policy_version="1"
        ),
        verification_status=VerificationStatus.USER_CONFIRMED,
        classification=DataClassification.L1,
        consent_state=ConsentState.NOT_REQUIRED,
        retention_policy=RetentionPolicy(
            policy_id="profile-v1",
            persistent=True,
        ),
    )

class FactResolutionContractTests(unittest.TestCase):

    def test_same_value_from_different_sources_can_coexist(self):
        result = resolve_fact_group(
            (
                make_fact(
                    "fact-user",
                    value=100,
                    source=FactSourceKind.USER,
                ),
                make_fact(
                    "fact-official",
                    value=100,
                    source=FactSourceKind.OFFICIAL_CONNECTOR,
                ),
            )
        )

        self.assertEqual(
            result.status,
            ResolutionStatus.RESOLVED,
        )
        self.assertEqual(
            set(result.candidate_fact_ids),
            {"fact-user", "fact-official"},
        )

    def test_different_values_same_semantics_are_conflict(self):
        result = resolve_fact_group(
            (
                make_fact("fact-a", value=100),
                make_fact("fact-b", value=200),
            )
        )

        self.assertEqual(
            result.status,
            ResolutionStatus.PROFILE_CONFLICT,
        )
        self.assertIsNone(result.selected_fact_id)

    def test_different_reference_periods_must_not_be_merged(self):
        with self.assertRaises(ValueError):
            resolve_fact_group(
                (
                    make_fact(
                        "fact-2025",
                        value=100,
                        start=date(2025, 1, 1),
                        end=date(2025, 12, 31),
                    ),
                    make_fact(
                        "fact-2026",
                        value=200,
                        start=date(2026, 1, 1),
                        end=date(2026, 12, 31),
                    ),
                )
            )

    def test_supersession_removes_old_fact_from_active_set(self):
        old = make_fact("fact-old", value=100)
        new = make_fact("fact-new", value=110)

        active = active_facts(
            (old, new),
            (
                Supersession(
                    old_fact_id="fact-old",
                    new_fact_id="fact-new",
                    reason="user correction",
                ),
            ),
        )

        self.assertEqual(
            tuple(f.fact_id for f in active),
            ("fact-new",),
        )

    def test_supersession_across_reference_periods_is_rejected(self):
        old = make_fact(
            "fact-old",
            value=100,
            start=date(2025, 1, 1),
            end=date(2025, 12, 31),
        )
        new = make_fact(
            "fact-new",
            value=110,
            start=date(2026, 1, 1),
            end=date(2026, 12, 31),
        )

        with self.assertRaises(ValueError):
            active_facts(
                (old, new),
                (
                    Supersession(
                        old_fact_id="fact-old",
                        new_fact_id="fact-new",
                        reason="invalid correction",
                    ),
                ),
            )

    def test_missing_superseding_fact_is_rejected(self):
        old = make_fact("fact-old", value=100)

        with self.assertRaises(LookupError):
            active_facts(
                (old,),
                (
                    Supersession(
                        old_fact_id="fact-old",
                        new_fact_id="fact-missing",
                        reason="invalid",
                    ),
                ),
            )

    def test_conflict_cannot_be_pinned_for_evaluation(self):
        conflict = resolve_fact_group(
            (
                make_fact("fact-a", value=100),
                make_fact("fact-b", value=200),
            )
        )

        with self.assertRaises(ValueError):
            pin_resolved_fact_set(
                context_id="eligibility-context-1",
                resolved=(conflict,),
                resolution_version="resolver-v1",
            )

    def test_resolved_fact_set_is_explicitly_pinned(self):
        result = resolve_fact_group(
            (
                make_fact("fact-a", value=100),
            )
        )

        pinned = pin_resolved_fact_set(
            context_id="eligibility-context-1",
            resolved=(result,),
            resolution_version="resolver-v1",
        )

        self.assertEqual(
            pinned.context_id,
            "eligibility-context-1",
        )
        self.assertEqual(
            pinned.resolution_version,
            "resolver-v1",
        )
        self.assertEqual(
            pinned.fact_ids,
            ("fact-a",),
        )
