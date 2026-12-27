from __future__ import annotations

from dataclasses import dataclass

from app.security.identity_session import ExternalIdentity


@dataclass(frozen=True)
class IdentityLinkAuthorization:
    link_event_id: str
    authenticated_account_id: str
    target_account_id: str
    provider: str
    subject: str
    reauth_verified: bool
    reauth_ref: str
    explicit_confirmation: bool
    audit_ref: str

    def __post_init__(self) -> None:
        text_fields = {
            "link_event_id": self.link_event_id,
            "authenticated_account_id":
                self.authenticated_account_id,
            "target_account_id": self.target_account_id,
            "provider": self.provider,
            "subject": self.subject,
            "reauth_ref": self.reauth_ref,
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
                "identity link requires authenticated "
                "account ownership"
            )

        if not self.reauth_verified:
            raise PermissionError(
                "identity link requires fresh reauthentication"
            )

        if not self.explicit_confirmation:
            raise PermissionError(
                "identity link requires explicit confirmation"
            )

    @property
    def external_identity(self) -> ExternalIdentity:
        return ExternalIdentity(
            provider=self.provider,
            subject=self.subject,
            email=None,
        )
