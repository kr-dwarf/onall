from __future__ import annotations

from dataclasses import dataclass
import hashlib
import hmac

from app.security.privacy_hard_gates import (
    SensitiveWithdrawalDisposition,
    SensitiveWithdrawalEvidence,
)


SENSITIVE_WITHDRAWAL_EVIDENCE_DOMAIN = (
    "ONALL:SENSITIVE_WITHDRAWAL_EVIDENCE:V1"
)


@dataclass(frozen=True)
class SensitiveWithdrawalPurgeEvidence:
    subject_pseudonym: str
    pseudonym_key_version: str
    future_processing_blocked: bool
    disposition: SensitiveWithdrawalDisposition
    purge_or_crypto_erasure_ref: str
    audit_evidence_ref: str

    def __post_init__(self) -> None:
        if (
            len(self.subject_pseudonym) != 64
            or any(c not in "0123456789abcdef"
                   for c in self.subject_pseudonym)
        ):
            raise ValueError(
                "subject_pseudonym must be lowercase HMAC-SHA256 hex"
            )

        if not self.pseudonym_key_version.strip():
            raise ValueError(
                "pseudonym_key_version must be non-empty"
            )

        if not self.future_processing_blocked:
            raise ValueError(
                "future processing must already be blocked"
            )

        if not self.purge_or_crypto_erasure_ref.strip():
            raise ValueError(
                "purge or crypto-erasure evidence reference required"
            )

        if not self.audit_evidence_ref.strip():
            raise ValueError(
                "audit evidence reference required"
            )


def pseudonymize_sensitive_withdrawal_subject(
    *,
    canonical_account_identifier: str,
    dedicated_key: bytes,
) -> str:
    if not canonical_account_identifier.strip():
        raise ValueError(
            "canonical_account_identifier must be non-empty"
        )

    if not isinstance(dedicated_key, bytes) or not dedicated_key:
        raise ValueError(
            "dedicated_key must be non-empty bytes"
        )

    message = (
        SENSITIVE_WITHDRAWAL_EVIDENCE_DOMAIN.encode("utf-8")
        + canonical_account_identifier.encode("utf-8")
    )

    return hmac.new(
        dedicated_key,
        message,
        hashlib.sha256,
    ).hexdigest()


def build_sensitive_withdrawal_purge_evidence(
    *,
    withdrawal: SensitiveWithdrawalEvidence,
    dedicated_key: bytes,
    pseudonym_key_version: str,
    audit_evidence_ref: str,
) -> SensitiveWithdrawalPurgeEvidence:
    return SensitiveWithdrawalPurgeEvidence(
        subject_pseudonym=pseudonymize_sensitive_withdrawal_subject(
            canonical_account_identifier=withdrawal.account_id,
            dedicated_key=dedicated_key,
        ),
        pseudonym_key_version=pseudonym_key_version,
        future_processing_blocked=(
            withdrawal.future_processing_blocked
        ),
        disposition=withdrawal.disposition,
        purge_or_crypto_erasure_ref=(
            withdrawal.purge_or_crypto_erasure_ref
        ),
        audit_evidence_ref=audit_evidence_ref,
    )
