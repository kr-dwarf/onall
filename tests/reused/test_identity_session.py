import unittest

from app.security.identity_session import (
    BrowserDataKind,
    BrowserStorageKind,
    ExternalIdentity,
    IdentityBindingDecision,
    OIDCCallbackEvidence,
    OIDCFlow,
    OIDCTransaction,
    SameSitePolicy,
    SessionCookiePolicy,
    browser_storage_allowed,
    decide_identity_binding,
    validate_oidc_callback,
)

def transaction():
    return OIDCTransaction(
        flow=OIDCFlow.AUTHORIZATION_CODE,
        state="state-123",
        nonce="nonce-456",
        pkce_code_challenge="challenge-789",
        redirect_uri="https://onall.example/auth/callback",
    )

def callback(**overrides):
    values = {
        "returned_state": "state-123",
        "validated_nonce": "nonce-456",
        "pkce_verified": True,
        "redirect_uri": "https://onall.example/auth/callback",
        "authorization_code_present": True,
        "server_validation_passed": True,
    }
    values.update(overrides)
    return OIDCCallbackEvidence(**values)

class IdentitySessionContractTests(unittest.TestCase):

    def test_valid_oidc_callback_passes(self):
        validate_oidc_callback(
            transaction(),
            callback(),
        )

    def test_state_mismatch_is_rejected(self):
        with self.assertRaises(ValueError):
            validate_oidc_callback(
                transaction(),
                callback(returned_state="wrong"),
            )

    def test_same_provider_subject_maps_existing_identity(self):
        incoming = ExternalIdentity(
            provider="google",
            subject="sub-1",
            email="same@example.com",
        )

        existing = (
            ExternalIdentity(
                provider="google",
                subject="sub-1",
                email="old@example.com",
            ),
        )

        self.assertEqual(
            decide_identity_binding(
                incoming,
                existing,
            ),
            IdentityBindingDecision.EXISTING_IDENTITY,
        )

    def test_same_email_different_subject_never_auto_merges(self):
        incoming = ExternalIdentity(
            provider="google",
            subject="sub-new",
            email="same@example.com",
        )

        existing = (
            ExternalIdentity(
                provider="google",
                subject="sub-old",
                email="same@example.com",
            ),
        )

        self.assertEqual(
            decide_identity_binding(
                incoming,
                existing,
            ),
            IdentityBindingDecision.NEW_IDENTITY,
        )

    def test_secure_server_managed_cookie_policy_passes(self):
        policy = SessionCookiePolicy(
            http_only=True,
            secure=True,
            same_site=SameSitePolicy.LAX,
            server_managed=True,
        )

        policy.validate()

    def test_non_httponly_session_cookie_is_rejected(self):
        policy = SessionCookiePolicy(
            http_only=False,
            secure=True,
            same_site=SameSitePolicy.LAX,
            server_managed=True,
        )

        with self.assertRaises(ValueError):
            policy.validate()

    def test_tokens_forbidden_in_localstorage_and_indexeddb(self):
        for storage in (
            BrowserStorageKind.LOCAL_STORAGE,
            BrowserStorageKind.INDEXED_DB,
        ):
            with self.subTest(storage=storage):
                self.assertFalse(
                    browser_storage_allowed(
                        BrowserDataKind.OIDC_TOKEN,
                        storage,
                    )
                )
