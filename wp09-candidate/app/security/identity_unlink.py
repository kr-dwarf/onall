from __future__ import annotations

from dataclasses import dataclass

from app.security.identity_session import ExternalIdentity


@dataclass(frozen=True)
class IdentityUnlinkAuthorization:
    unlink_event_id: str
    authenticated_account_id: str
    target_account_id: str
    provider: str
    subject: str

    reauth_verified: bool
    reauth_ref: str

    explicit_confirmation: bool

    revocation_verified: bool
    revocation_ref: str

    collection_stop_verified: bool
    collection_stop_ref: str

    retention_ref: str
    audit_ref: str

    def __post_init__(self) -> None:
        text_fields = {
            "unlink_event_id": self.unlink_event_id,
            "authenticated_account_id":
                self.authenticated_account_id,
            "target_account_id": self.target_account_id,
            "provider": self.provider,
            "subject": self.subject,
            "reauth_ref": self.reauth_ref,
            "revocation_ref": self.revocation_ref,
            "collection_stop_ref":
                self.collection_stop_ref,
            "retention_ref": self.retention_ref,
            "audit_ref": self.audit_ref,
        }

        for name, value in text_fields.items():
            if not value.strip():
                raise ValueError(
                    "{} must be non-empty".format(name)
                )

        if (
            self.authenticated_account_id
            != self.target_account_id
        ):
            raise PermissionError(
                "identity unlink requires authenticated "
                "account ownership"
            )

        if not self.reauth_verified:
            raise PermissionError(
                "identity unlink requires fresh reauthentication"
            )

        if not self.explicit_confirmation:
            raise PermissionError(
                "identity unlink requires explicit confirmation"
            )

        if not self.revocation_verified:
            raise PermissionError(
                "identity unlink requires verified revocation"
            )

        if not self.collection_stop_verified:
            raise PermissionError(
                "identity unlink requires verified collection stop"
            )

    @property
    def external_identity(self) -> ExternalIdentity:
        return ExternalIdentity(
            provider=self.provider,
            subject=self.subject,
            email=None,
        )
