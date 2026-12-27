from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Optional


class OIDCFlow(str, Enum):
    AUTHORIZATION_CODE = "AUTHORIZATION_CODE"


class SameSitePolicy(str, Enum):
    LAX = "LAX"
    STRICT = "STRICT"


class BrowserStorageKind(str, Enum):
    MEMORY = "MEMORY"
    COOKIE = "COOKIE"
    LOCAL_STORAGE = "LOCAL_STORAGE"
    INDEXED_DB = "INDEXED_DB"


class BrowserDataKind(str, Enum):
    OIDC_TOKEN = "OIDC_TOKEN"
    SESSION_SECRET = "SESSION_SECRET"
    L2_DATA = "L2_DATA"
    L3_DATA = "L3_DATA"


class IdentityBindingDecision(str, Enum):
    EXISTING_IDENTITY = "EXISTING_IDENTITY"
    NEW_IDENTITY = "NEW_IDENTITY"


@dataclass(frozen=True)
class OIDCTransaction:
    flow: OIDCFlow
    state: str
    nonce: str
    pkce_code_challenge: str
    redirect_uri: str

    def __post_init__(self) -> None:
        if self.flow is not OIDCFlow.AUTHORIZATION_CODE:
            raise ValueError(
                "only OIDC Authorization Code flow is permitted"
            )

        if not self.state.strip():
            raise ValueError("OIDC state must be non-empty")

        if not self.nonce.strip():
            raise ValueError("OIDC nonce must be non-empty")

        if not self.pkce_code_challenge.strip():
            raise ValueError("PKCE code challenge is required")

        if not self.redirect_uri.strip():
            raise ValueError("redirect_uri must be non-empty")


@dataclass(frozen=True)
class OIDCCallbackEvidence:
    returned_state: str
    validated_nonce: str
    pkce_verified: bool
    redirect_uri: str
    authorization_code_present: bool
    server_validation_passed: bool


def validate_oidc_callback(
    transaction: OIDCTransaction,
    callback: OIDCCallbackEvidence,
) -> None:
    if not callback.authorization_code_present:
        raise ValueError("authorization code is required")

    if callback.returned_state != transaction.state:
        raise ValueError("OIDC state mismatch")

    if callback.validated_nonce != transaction.nonce:
        raise ValueError("OIDC nonce mismatch")

    if not callback.pkce_verified:
        raise ValueError("PKCE verification failed")

    if callback.redirect_uri != transaction.redirect_uri:
        raise ValueError("redirect URI exact match required")

    if not callback.server_validation_passed:
        raise ValueError("OIDC server validation required")


@dataclass(frozen=True)
class ExternalIdentity:
    provider: str
    subject: str
    email: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.provider.strip():
            raise ValueError("identity provider must be non-empty")

        if not self.subject.strip():
            raise ValueError("provider subject must be non-empty")


def decide_identity_binding(
    incoming: ExternalIdentity,
    existing: tuple[ExternalIdentity, ...],
) -> IdentityBindingDecision:
    for identity in existing:
        if (
            identity.provider == incoming.provider
            and identity.subject == incoming.subject
        ):
            return IdentityBindingDecision.EXISTING_IDENTITY

    return IdentityBindingDecision.NEW_IDENTITY


@dataclass(frozen=True)
class SessionCookiePolicy:
    http_only: bool
    secure: bool
    same_site: SameSitePolicy
    server_managed: bool

    def validate(self) -> None:
        if not self.http_only:
            raise ValueError("session cookie must be HttpOnly")

        if not self.secure:
            raise ValueError("session cookie must be Secure")

        if self.same_site not in (
            SameSitePolicy.LAX,
            SameSitePolicy.STRICT,
        ):
            raise ValueError(
                "session cookie must define SameSite protection"
            )

        if not self.server_managed:
            raise ValueError("session must be server-managed")


def browser_storage_allowed(
    data_kind: BrowserDataKind,
    storage_kind: BrowserStorageKind,
) -> bool:
    if data_kind in (
        BrowserDataKind.OIDC_TOKEN,
        BrowserDataKind.SESSION_SECRET,
        BrowserDataKind.L2_DATA,
        BrowserDataKind.L3_DATA,
    ):
        if storage_kind in (
            BrowserStorageKind.LOCAL_STORAGE,
            BrowserStorageKind.INDEXED_DB,
        ):
            return False

    return True
