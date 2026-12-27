from __future__ import annotations

from datetime import date, datetime
import json
from decimal import Decimal
from typing import Any, Callable, Optional, Tuple

import psycopg

from app.db.credentials import profile_database_dsn
from app.domain.fact_registry import FactValueType
from app.domain.fact_resolution import Supersession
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

from app.domain.profiles import (
    AccountRef,
    BusinessProfile,
    HouseholdContext,
    PersonalProfile,
    UserPreferences,
)

from app.profile_service.sensitive_withdrawal_evidence import (
    SensitiveWithdrawalPurgeEvidence,
)

from app.security.account_recovery import (
    AccountRecoveryCase,
    RecoveryGateEvidence,
    RecoveryGateEvidenceLog,
    RecoveryGateResult,
)

from app.security.erasure import (
    DeletionState,
    ErasureCase,
    ErasureEvidence,
    ExternalErasureState,
    ExternalProcessorErasure,
)

from app.security.erasure_policy import (
    ErasurePolicy,
    ErasureRevalidationRequirement,
)

from app.security.privacy_registry import (
    ConsentDecision,
    ConsentLedger,
    ConsentPurpose,
    ConsentRecord,
)
from app.security.identity_link import IdentityLinkAuthorization
from app.security.identity_unlink import IdentityUnlinkAuthorization
from app.security.identity_session import ExternalIdentity


def _encode_source_fact_value(
    value_type: FactValueType,
    fact: Fact,
) -> Optional[str]:
    if fact.state is not FactState.VALUE_PRESENT:
        return None

    value = fact.value

    if value_type is FactValueType.BOOLEAN:
        if type(value) is not bool:
            raise ValueError("BOOLEAN Fact requires bool value")
        return "true" if value else "false"

    if value_type is FactValueType.INTEGER:
        if type(value) is not int:
            raise ValueError("INTEGER Fact requires int value")
        return str(value)

    if value_type is FactValueType.DECIMAL:
        if isinstance(value, bool) or not isinstance(value, (int, Decimal)):
            raise ValueError("DECIMAL Fact requires exact numeric value")
        return str(Decimal(value))

    if value_type is FactValueType.DATE:
        if not isinstance(value, date) or isinstance(value, datetime):
            raise ValueError("DATE Fact requires date value")
        return value.isoformat()

    if value_type in (FactValueType.TEXT, FactValueType.ENUM):
        if not isinstance(value, str):
            raise ValueError("TEXT/ENUM Fact requires str value")
        return value

    raise ValueError("unsupported Fact value type")


def _decode_source_fact_value(
    value_type: FactValueType,
    value_text: Optional[str],
) -> Any:
    if value_text is None:
        return None
    if value_type is FactValueType.BOOLEAN:
        return value_text == "true"
    if value_type is FactValueType.INTEGER:
        return int(value_text)
    if value_type is FactValueType.DECIMAL:
        return Decimal(value_text)
    if value_type is FactValueType.DATE:
        return date.fromisoformat(value_text)
    if value_type in (FactValueType.TEXT, FactValueType.ENUM):
        return value_text
    raise ValueError("unsupported Fact value type")


_APPEND_SOURCE_FACT_SQL = """
SELECT public.append_source_fact(
    %s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,
    %s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s
)
"""

_GET_SOURCE_FACT_SQL = """
SELECT
    fact_id, fact_key, fact_definition_version,
    subject_type, subject_id, context_type, context_id,
    state, value_type, value_text,
    source_kind, source_ref, observed_at, source_version,
    reference_period_start, reference_period_end, effective_date,
    freshness_valid_until, freshness_policy_version,
    verification_status, classification, consent_state,
    retention_policy_id, retention_persistent, taxonomy_version
FROM public.source_facts
WHERE fact_id = %s
  AND account_id = %s
"""

_APPEND_SOURCE_FACT_SUPERSESSION_SQL = """
SELECT public.append_source_fact_supersession(%s, %s, %s, %s)
"""

_PURGE_WITHDRAWN_SENSITIVE_SOURCE_FACTS_SQL = """
SELECT public.purge_withdrawn_sensitive_source_facts(%s)
"""


_APPEND_SENSITIVE_WITHDRAWAL_PURGE_EVIDENCE_SQL = """
SELECT public.append_sensitive_withdrawal_purge_evidence(
    %s, %s, %s, %s, %s, %s
)
"""


_START_ERASURE_CASE_SQL = """
SELECT public.start_erasure_case(%s, %s, %s, %s)
"""

_APPEND_ERASURE_TRANSITION_SQL = """
SELECT public.append_erasure_transition(%s, %s, %s)
"""

_APPEND_EXTERNAL_PROCESSOR_ERASURE_SQL = """
SELECT public.append_external_processor_erasure(
    %s, %s, %s, %s, %s, %s
)
"""


_APPEND_ERASURE_POLICY_SNAPSHOT_SQL = """
SELECT public.append_erasure_policy_snapshot(%s, %s::jsonb)
"""

_APPEND_ERASURE_REVALIDATION_REQUIREMENT_SQL = """
SELECT public.append_erasure_revalidation_requirement(
    %s, %s, %s, %s, %s
)
"""

_GET_ERASURE_CASE_SQL = """
SELECT case_id, account_id, backup_erasure_ledger_required
FROM public.erasure_cases
WHERE case_id = %s
"""

_GET_ERASURE_EVIDENCE_SQL = """
SELECT sequence, state, evidence_ref
FROM public.erasure_evidence
WHERE case_id = %s
ORDER BY sequence
"""

_GET_ERASURE_PROCESSORS_SQL = """
SELECT DISTINCT ON (processor_id)
    processor_id,
    state,
    request_ref,
    processor_receipt_ref,
    verification_ref
FROM public.erasure_external_processor_events
WHERE case_id = %s
ORDER BY processor_id, sequence DESC
"""

_CREATE_ACCOUNT_SQL = """
INSERT INTO public.accounts (account_id)
VALUES (%s)
"""

_CREATE_PERSONAL_PROFILE_SQL = """
INSERT INTO public.personal_profiles (
    profile_id,
    account_id
)
VALUES (%s, %s)
"""

_CREATE_EXTERNAL_IDENTITY_SQL = """
INSERT INTO public.external_identities (
    account_id,
    provider,
    subject
)
VALUES (%s, %s, %s)
"""

_GET_PERSONAL_PROFILE_SQL = """
SELECT
    profile_id,
    account_id
FROM public.personal_profiles
WHERE account_id = %s
"""

_FIND_ACCOUNT_BY_EXTERNAL_IDENTITY_SQL = """
SELECT account_id
FROM public.external_identities
WHERE provider = %s
  AND subject = %s
"""

_CREATE_IDENTITY_LINK_EVENT_SQL = """
INSERT INTO public.identity_link_events (
    link_event_id,
    account_id,
    provider,
    subject,
    reauth_ref,
    audit_ref
)
VALUES (%s, %s, %s, %s, %s, %s)
"""

_CREATE_ACCOUNT_RECOVERY_CASE_SQL = """
SELECT public.create_account_recovery_case(
    %s,
    %s,
    %s,
    %s
)
"""

_GET_ACCOUNT_RECOVERY_CASE_SQL = """
SELECT
    recovery_case_id,
    account_id,
    request_ref,
    audit_ref
FROM public.account_recovery_cases
WHERE recovery_case_id = %s
"""

_APPEND_ACCOUNT_RECOVERY_GATE_EVENT_SQL = """
SELECT public.append_account_recovery_gate_event(
    %s,
    %s,
    %s,
    %s,
    %s,
    %s
)
"""

_GET_ACCOUNT_RECOVERY_GATE_EVENTS_SQL = """
SELECT
    recovery_event_id,
    recovery_case_id,
    sequence,
    result,
    evidence_ref,
    audit_ref
FROM public.account_recovery_gate_events
WHERE recovery_case_id = %s
ORDER BY sequence
"""


_APPEND_CONSENT_RECORD_SQL = """
SELECT public.append_consent_record(
    %s,
    %s,
    %s,
    %s,
    %s,
    %s
)
"""

_GET_CONSENT_LEDGER_SQL = """
SELECT
    consent_id,
    account_id,
    purpose,
    consent_version,
    decision,
    sequence
FROM public.consent_records
WHERE account_id = %s
ORDER BY sequence
"""


_CREATE_USER_PREFERENCES_SQL = """
INSERT INTO public.user_preferences (
    account_id
)
VALUES (%s)
"""

_GET_USER_PREFERENCES_SQL = """
SELECT account_id
FROM public.user_preferences
WHERE account_id = %s
"""


_CREATE_HOUSEHOLD_CONTEXT_SQL = """
INSERT INTO public.household_contexts (
    account_id
)
VALUES (%s)
"""

_APPEND_HOUSEHOLD_FACT_REF_SQL = """
SELECT public.append_household_context_fact_ref(
    %s,
    %s
)
"""

_GET_HOUSEHOLD_CONTEXT_SQL = """
SELECT account_id
FROM public.household_contexts
WHERE account_id = %s
"""

_LIST_HOUSEHOLD_FACT_REFS_SQL = """
SELECT fact_ref
FROM public.household_context_fact_refs
WHERE account_id = %s
ORDER BY ordinal_position, fact_ref
"""


_CREATE_BUSINESS_PROFILE_SQL = """
INSERT INTO public.business_profiles (
    profile_id,
    account_id,
    internal_label
)
VALUES (%s, %s, %s)
"""

_GET_BUSINESS_PROFILE_SQL = """
SELECT
    profile_id,
    account_id,
    internal_label
FROM public.business_profiles
WHERE account_id = %s
  AND profile_id = %s
"""

_LIST_BUSINESS_PROFILES_SQL = """
SELECT
    profile_id,
    account_id,
    internal_label
FROM public.business_profiles
WHERE account_id = %s
ORDER BY created_at, profile_id
"""


_UNLINK_EXTERNAL_IDENTITY_SQL = """
SELECT public.unlink_external_identity(
    %s,
    %s,
    %s,
    %s,
    %s,
    %s,
    %s,
    %s,
    %s
)
"""

_DELETE_ACCOUNT_SQL = """
DELETE FROM public.accounts
WHERE account_id = %s
"""


class ProfileRepository:
    """Persistence owned by the Profile Service boundary only."""

    def __init__(
        self,
        *,
        connect: Callable = psycopg.connect,
        dsn_factory: Callable[[], str] = profile_database_dsn,
    ) -> None:
        self._connect = connect
        self._dsn_factory = dsn_factory

    def create_account_with_personal_profile(
        self,
        *,
        account_id: str,
        profile_id: str,
    ) -> PersonalProfile:
        account = AccountRef(account_id)
        personal = PersonalProfile(
            profile_id=profile_id,
            account_id=account.account_id,
        )

        # One connection context = one transaction.
        # Either both structural rows persist or neither does.
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _CREATE_ACCOUNT_SQL,
                    (account.account_id,),
                )
                cursor.execute(
                    _CREATE_PERSONAL_PROFILE_SQL,
                    (
                        personal.profile_id,
                        personal.account_id,
                    ),
                )

        return personal

    def create_signup_with_external_identity(
        self,
        *,
        account_id: str,
        profile_id: str,
        provider: str,
        subject: str,
    ) -> PersonalProfile:
        account = AccountRef(account_id)
        personal = PersonalProfile(
            profile_id=profile_id,
            account_id=account.account_id,
        )
        identity = ExternalIdentity(
            provider=provider,
            subject=subject,
            email=None,
        )

        # Account + empty Personal Profile + provider identity
        # are one signup transaction.
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _CREATE_ACCOUNT_SQL,
                    (account.account_id,),
                )
                cursor.execute(
                    _CREATE_PERSONAL_PROFILE_SQL,
                    (
                        personal.profile_id,
                        personal.account_id,
                    ),
                )
                cursor.execute(
                    _CREATE_EXTERNAL_IDENTITY_SQL,
                    (
                        account.account_id,
                        identity.provider,
                        identity.subject,
                    ),
                )

        return personal

    def link_external_identity(
        self,
        *,
        authorization: IdentityLinkAuthorization,
    ) -> AccountRef:
        identity = authorization.external_identity

        # The identity row and its required link evidence
        # persist atomically or neither persists.
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _CREATE_EXTERNAL_IDENTITY_SQL,
                    (
                        authorization.target_account_id,
                        identity.provider,
                        identity.subject,
                    ),
                )
                cursor.execute(
                    _CREATE_IDENTITY_LINK_EVENT_SQL,
                    (
                        authorization.link_event_id,
                        authorization.target_account_id,
                        identity.provider,
                        identity.subject,
                        authorization.reauth_ref,
                        authorization.audit_ref,
                    ),
                )

        return AccountRef(
            account_id=authorization.target_account_id,
        )

    def unlink_external_identity(
        self,
        *,
        authorization: IdentityUnlinkAuthorization,
    ) -> AccountRef:
        identity = authorization.external_identity

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _UNLINK_EXTERNAL_IDENTITY_SQL,
                    (
                        authorization.unlink_event_id,
                        authorization.target_account_id,
                        identity.provider,
                        identity.subject,
                        authorization.reauth_ref,
                        authorization.revocation_ref,
                        authorization.collection_stop_ref,
                        authorization.retention_ref,
                        authorization.audit_ref,
                    ),
                )

        return AccountRef(
            account_id=authorization.target_account_id,
        )

    def create_account_recovery_case(
        self,
        *,
        recovery_case: AccountRecoveryCase,
    ) -> AccountRecoveryCase:
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _CREATE_ACCOUNT_RECOVERY_CASE_SQL,
                    (
                        recovery_case.recovery_case_id,
                        recovery_case.account_id,
                        recovery_case.request_ref,
                        recovery_case.audit_ref,
                    ),
                )

        return recovery_case

    def get_account_recovery_case(
        self,
        *,
        recovery_case_id: str,
    ) -> AccountRecoveryCase:
        if not recovery_case_id.strip():
            raise ValueError(
                "recovery_case_id must be non-empty"
            )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_ACCOUNT_RECOVERY_CASE_SQL,
                    (recovery_case_id,),
                )

                row = cursor.fetchone()

        if row is None:
            raise LookupError(
                "account recovery case not found"
            )

        return AccountRecoveryCase(
            recovery_case_id=row[0],
            account_id=row[1],
            request_ref=row[2],
            audit_ref=row[3],
        )

    def append_account_recovery_gate_evidence(
        self,
        *,
        evidence: RecoveryGateEvidence,
    ) -> RecoveryGateEvidence:
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_ACCOUNT_RECOVERY_GATE_EVENT_SQL,
                    (
                        evidence.recovery_event_id,
                        evidence.recovery_case_id,
                        evidence.sequence,
                        evidence.result.value,
                        evidence.evidence_ref,
                        evidence.audit_ref,
                    ),
                )

        return evidence

    def get_account_recovery_gate_evidence(
        self,
        *,
        recovery_case_id: str,
    ) -> RecoveryGateEvidenceLog:
        if not recovery_case_id.strip():
            raise ValueError(
                "recovery_case_id must be non-empty"
            )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_ACCOUNT_RECOVERY_GATE_EVENTS_SQL,
                    (recovery_case_id,),
                )

                rows = cursor.fetchall()

        return RecoveryGateEvidenceLog(
            recovery_case_id=recovery_case_id,
            events=tuple(
                RecoveryGateEvidence(
                    recovery_event_id=row[0],
                    recovery_case_id=row[1],
                    sequence=row[2],
                    result=RecoveryGateResult(row[3]),
                    evidence_ref=row[4],
                    audit_ref=row[5],
                )
                for row in rows
            ),
        )

    def append_consent_record(
        self,
        *,
        record: ConsentRecord,
    ) -> ConsentRecord:
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_CONSENT_RECORD_SQL,
                    (
                        record.consent_id,
                        record.account_id,
                        record.purpose.value,
                        record.consent_version,
                        record.decision.value,
                        record.sequence,
                    ),
                )

        return record

    def get_consent_ledger(
        self,
        *,
        account_id: str,
    ) -> ConsentLedger:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_CONSENT_LEDGER_SQL,
                    (account.account_id,),
                )

                rows = cursor.fetchall()

        return ConsentLedger(
            records=tuple(
                ConsentRecord(
                    consent_id=row[0],
                    account_id=row[1],
                    purpose=ConsentPurpose(row[2]),
                    consent_version=row[3],
                    decision=ConsentDecision(row[4]),
                    sequence=row[5],
                )
                for row in rows
            )
        )

    def create_user_preferences(
        self,
        *,
        account_id: str,
    ) -> UserPreferences:
        account = AccountRef(account_id)

        preferences = UserPreferences(
            account_id=account.account_id,
            values={},
        )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _CREATE_USER_PREFERENCES_SQL,
                    (preferences.account_id,),
                )

        return preferences

    def get_user_preferences(
        self,
        *,
        account_id: str,
    ) -> UserPreferences:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_USER_PREFERENCES_SQL,
                    (account.account_id,),
                )

                row = cursor.fetchone()

                if row is None:
                    raise LookupError(
                        "user preferences do not exist"
                    )

        return UserPreferences(
            account_id=row[0],
            values={},
        )

    def create_household_context(
        self,
        *,
        account_id: str,
        aggregate_fact_refs: tuple[str, ...] = (),
    ) -> HouseholdContext:
        account = AccountRef(account_id)
        refs = tuple(aggregate_fact_refs)

        for fact_ref in refs:
            if not fact_ref.strip():
                raise ValueError(
                    "household aggregate fact_ref must be non-empty"
                )

        household = HouseholdContext(
            account_id=account.account_id,
            aggregate_fact_refs=refs,
        )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _CREATE_HOUSEHOLD_CONTEXT_SQL,
                    (household.account_id,),
                )

                for fact_ref in household.aggregate_fact_refs:
                    cursor.execute(
                        _APPEND_HOUSEHOLD_FACT_REF_SQL,
                        (
                            household.account_id,
                            fact_ref,
                        ),
                    )

                    row = cursor.fetchone()

                    if row is None or row[0] is None:
                        raise LookupError(
                            "household context does not exist"
                        )

        return household

    def get_household_context(
        self,
        *,
        account_id: str,
    ) -> HouseholdContext:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_HOUSEHOLD_CONTEXT_SQL,
                    (account.account_id,),
                )
                row = cursor.fetchone()

                if row is None:
                    raise LookupError(
                        "household context does not exist"
                    )

                cursor.execute(
                    _LIST_HOUSEHOLD_FACT_REFS_SQL,
                    (account.account_id,),
                )
                refs = tuple(
                    item[0]
                    for item in cursor.fetchall()
                )

        return HouseholdContext(
            account_id=row[0],
            aggregate_fact_refs=refs,
        )

    def add_household_fact_ref(
        self,
        *,
        account_id: str,
        fact_ref: str,
    ) -> None:
        account = AccountRef(account_id)

        if not fact_ref.strip():
            raise ValueError(
                "household aggregate fact_ref must be non-empty"
            )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_HOUSEHOLD_FACT_REF_SQL,
                    (
                        account.account_id,
                        fact_ref,
                    ),
                )

                row = cursor.fetchone()

                if row is None or row[0] is None:
                    raise LookupError(
                        "household context does not exist"
                    )

    def create_business_profile(
        self,
        *,
        account_id: str,
        profile_id: str,
        internal_label: str,
    ) -> BusinessProfile:
        account = AccountRef(account_id)

        business = BusinessProfile(
            profile_id=profile_id,
            account_id=account.account_id,
            internal_label=internal_label,
            fact_refs=(),
        )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _CREATE_BUSINESS_PROFILE_SQL,
                    (
                        business.profile_id,
                        business.account_id,
                        business.internal_label,
                    ),
                )

        return business

    def get_business_profile(
        self,
        *,
        account_id: str,
        profile_id: str,
    ) -> BusinessProfile:
        account = AccountRef(account_id)

        if not profile_id.strip():
            raise ValueError(
                "business profile_id must be non-empty"
            )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_BUSINESS_PROFILE_SQL,
                    (
                        account.account_id,
                        profile_id,
                    ),
                )
                row = cursor.fetchone()

        if row is None:
            raise LookupError(
                "business profile does not exist"
            )

        return BusinessProfile(
            profile_id=row[0],
            account_id=row[1],
            internal_label=row[2],
            fact_refs=(),
        )

    def list_business_profiles(
        self,
        *,
        account_id: str,
    ) -> tuple[BusinessProfile, ...]:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _LIST_BUSINESS_PROFILES_SQL,
                    (account.account_id,),
                )
                rows = cursor.fetchall()

        return tuple(
            BusinessProfile(
                profile_id=row[0],
                account_id=row[1],
                internal_label=row[2],
                fact_refs=(),
            )
            for row in rows
        )

    def get_personal_profile(
        self,
        *,
        account_id: str,
    ) -> PersonalProfile:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_PERSONAL_PROFILE_SQL,
                    (account.account_id,),
                )
                row = cursor.fetchone()

        if row is None:
            raise LookupError(
                "personal profile does not exist"
            )

        return PersonalProfile(
            profile_id=row[0],
            account_id=row[1],
        )

    def find_account_by_external_identity(
        self,
        *,
        provider: str,
        subject: str,
    ):
        identity = ExternalIdentity(
            provider=provider,
            subject=subject,
            email=None,
        )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _FIND_ACCOUNT_BY_EXTERNAL_IDENTITY_SQL,
                    (
                        identity.provider,
                        identity.subject,
                    ),
                )
                row = cursor.fetchone()

        if row is None:
            return None

        return AccountRef(
            account_id=row[0],
        )

    def append_source_fact(
        self,
        *,
        account_id: str,
        fact: Fact,
        value_type: FactValueType,
    ) -> Fact:
        account = AccountRef(account_id)

        if (
            fact.subject.subject_type != "ACCOUNT"
            or fact.subject.subject_id != account.account_id
            or fact.subject.context_type != "PERSONAL_PROFILE"
        ):
            raise ValueError(
                "P3C-011 requires Account-owned Personal Profile Fact"
            )

        if fact.provenance.source_kind is FactSourceKind.DERIVED:
            raise ValueError(
                "DERIVED Fact persistence is outside P3C-011"
            )

        if (
            fact.provenance.derivation_rule_version is not None
            or fact.provenance.source_fact_refs
        ):
            raise ValueError(
                "source Fact must not carry derivation bindings"
            )

        if fact.metadata is not None:
            raise ValueError(
                "Fact metadata persistence is not defined in P3C-011"
            )

        if not fact.persistent_storage_allowed:
            raise ValueError("Fact is not eligible for persistent storage")

        value_text = _encode_source_fact_value(value_type, fact)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_SOURCE_FACT_SQL,
                    (
                        fact.fact_id,
                        account.account_id,
                        fact.definition.fact_key,
                        fact.definition.version,
                        fact.subject.subject_type,
                        fact.subject.subject_id,
                        fact.subject.context_type,
                        fact.subject.context_id,
                        fact.state.value,
                        value_type.value,
                        value_text,
                        fact.provenance.source_kind.value,
                        fact.provenance.source_ref,
                        fact.provenance.observed_at,
                        fact.provenance.source_version,
                        fact.reference_period.start,
                        fact.reference_period.end,
                        fact.reference_period.effective_date,
                        fact.freshness.valid_until,
                        fact.freshness.policy_version,
                        fact.verification_status.value,
                        fact.classification.value,
                        fact.consent_state.value,
                        fact.retention_policy.policy_id,
                        fact.retention_policy.persistent,
                        fact.taxonomy_version,
                    ),
                )

        return fact

    def get_source_fact(
        self,
        *,
        account_id: str,
        fact_id: str,
    ) -> Tuple[Fact, FactValueType]:
        account = AccountRef(account_id)
        if not fact_id.strip():
            raise ValueError("fact_id must be non-empty")

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _GET_SOURCE_FACT_SQL,
                    (fact_id, account.account_id),
                )
                row = cursor.fetchone()

        if row is None:
            raise LookupError("source Fact not found")

        value_type = FactValueType(row[8])
        fact = Fact(
            fact_id=row[0],
            definition=FactDefinitionRef(row[1], row[2]),
            subject=FactSubjectRef(
                subject_type=row[3],
                subject_id=row[4],
                context_type=row[5],
                context_id=row[6],
            ),
            state=FactState(row[7]),
            value=_decode_source_fact_value(value_type, row[9]),
            provenance=FactProvenance(
                source_kind=FactSourceKind(row[10]),
                source_ref=row[11],
                observed_at=row[12],
                source_version=row[13],
            ),
            reference_period=ReferencePeriod(
                start=row[14],
                end=row[15],
                effective_date=row[16],
            ),
            freshness=FreshnessPolicy(
                valid_until=row[17],
                policy_version=row[18],
            ),
            verification_status=VerificationStatus(row[19]),
            classification=DataClassification(row[20]),
            consent_state=ConsentState(row[21]),
            retention_policy=RetentionPolicy(
                policy_id=row[22],
                persistent=row[23],
            ),
            taxonomy_version=row[24],
        )
        return fact, value_type

    def append_source_fact_supersession(
        self,
        *,
        account_id: str,
        supersession: Supersession,
    ) -> Supersession:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_SOURCE_FACT_SUPERSESSION_SQL,
                    (
                        account.account_id,
                        supersession.old_fact_id,
                        supersession.new_fact_id,
                        supersession.reason,
                    ),
                )

        return supersession

    def purge_withdrawn_sensitive_source_facts(
        self,
        *,
        account_id: str,
    ) -> int:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _PURGE_WITHDRAWN_SENSITIVE_SOURCE_FACTS_SQL,
                    (account.account_id,),
                )
                row = cursor.fetchone()

        if row is None:
            raise RuntimeError("sensitive withdrawal purge returned no result")

        return int(row[0])

    def append_sensitive_withdrawal_purge_evidence(
        self,
        *,
        evidence: SensitiveWithdrawalPurgeEvidence,
    ) -> int:
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_SENSITIVE_WITHDRAWAL_PURGE_EVIDENCE_SQL,
                    (
                        evidence.subject_pseudonym,
                        evidence.pseudonym_key_version,
                        evidence.future_processing_blocked,
                        evidence.disposition.value,
                        evidence.purge_or_crypto_erasure_ref,
                        evidence.audit_evidence_ref,
                    ),
                )
                row = cursor.fetchone()

        if row is None:
            raise RuntimeError(
                "sensitive withdrawal purge evidence append returned no result"
            )

        return int(row[0])

    def start_erasure_case(
        self,
        *,
        case: ErasureCase,
    ) -> ErasureCase:
        if (
            case.state is not DeletionState.DELETION_REQUESTED
            or len(case.evidence) != 1
            or case.evidence[0].sequence != 1
            or case.evidence[0].state
            is not DeletionState.DELETION_REQUESTED
            or case.external_processors
        ):
            raise ValueError(
                "new erasure case must contain only initial deletion request"
            )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _START_ERASURE_CASE_SQL,
                    (
                        case.case_id,
                        case.account_id,
                        case.evidence[0].evidence_ref,
                        case.backup_erasure_ledger_required,
                    ),
                )

        return case

    def append_erasure_transition(
        self,
        *,
        case_id: str,
        new_state: DeletionState,
        evidence_ref: str,
    ) -> None:
        if not case_id.strip():
            raise ValueError("case_id must be non-empty")
        if not evidence_ref.strip():
            raise ValueError("evidence_ref must be non-empty")

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_ERASURE_TRANSITION_SQL,
                    (case_id, new_state.value, evidence_ref),
                )

    def append_external_processor_erasure(
        self,
        *,
        case_id: str,
        processor: ExternalProcessorErasure,
    ) -> ExternalProcessorErasure:
        if not case_id.strip():
            raise ValueError("case_id must be non-empty")

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_EXTERNAL_PROCESSOR_ERASURE_SQL,
                    (
                        case_id,
                        processor.processor_id,
                        processor.state.value,
                        processor.request_ref,
                        processor.processor_receipt_ref,
                        processor.verification_ref,
                    ),
                )

        return processor

    def append_erasure_policy_snapshot(
        self,
        *,
        policy: ErasurePolicy,
    ) -> ErasurePolicy:
        dependencies = json.dumps(
            [
                {
                    "dependency_id": item.dependency_id,
                    "kind": item.kind.value,
                }
                for item in policy.dependencies
            ],
            sort_keys=True,
            separators=(",", ":"),
        )

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_ERASURE_POLICY_SNAPSHOT_SQL,
                    (policy.version, dependencies),
                )

        return policy

    def append_erasure_revalidation_requirement(
        self,
        *,
        requirement: ErasureRevalidationRequirement,
    ) -> ErasureRevalidationRequirement:
        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _APPEND_ERASURE_REVALIDATION_REQUIREMENT_SQL,
                    (
                        requirement.case_id,
                        requirement.prior_policy_version,
                        requirement.current_policy_version,
                        requirement.dependency.kind.value,
                        requirement.dependency.dependency_id,
                    ),
                )

        return requirement

    def get_erasure_case(
        self,
        *,
        case_id: str,
    ) -> ErasureCase:
        if not case_id.strip():
            raise ValueError("case_id must be non-empty")

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(_GET_ERASURE_CASE_SQL, (case_id,))
                row = cursor.fetchone()

                if row is None:
                    raise LookupError("erasure case not found")

                cursor.execute(_GET_ERASURE_EVIDENCE_SQL, (case_id,))
                evidence_rows = cursor.fetchall()

                cursor.execute(_GET_ERASURE_PROCESSORS_SQL, (case_id,))
                processor_rows = cursor.fetchall()

        evidence = tuple(
            ErasureEvidence(
                sequence=item[0],
                state=DeletionState(item[1]),
                evidence_ref=item[2],
            )
            for item in evidence_rows
        )
        processors = tuple(
            ExternalProcessorErasure(
                processor_id=item[0],
                state=ExternalErasureState(item[1]),
                request_ref=item[2],
                processor_receipt_ref=item[3],
                verification_ref=item[4],
            )
            for item in processor_rows
        )

        if not evidence:
            raise ValueError("persisted erasure case has no evidence")

        return ErasureCase(
            case_id=row[0],
            account_id=row[1],
            state=evidence[-1].state,
            evidence=evidence,
            backup_erasure_ledger_required=row[2],
            external_processors=processors,
        )

    def delete_account(
        self,
        *,
        account_id: str,
    ) -> bool:
        account = AccountRef(account_id)

        with self._connect(self._dsn_factory()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    _DELETE_ACCOUNT_SQL,
                    (account.account_id,),
                )
                deleted = cursor.rowcount

        return deleted == 1
