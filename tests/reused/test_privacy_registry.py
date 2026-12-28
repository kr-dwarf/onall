import unittest

from app.domain.facts import DataClassification

from app.security.privacy_registry import (
    ConsentDecision,
    ConsentLedger,
    ConsentPurpose,
    ConsentRecord,
    DataInventoryEntry,
    InventoryRegistry,
    RetentionMode,
    StoreKind,
    append_consent,
    authorize_persistent_processing,
)

def consent(
    consent_id,
    purpose,
    decision=ConsentDecision.GRANTED,
    sequence=1,
    account_id="acct-1",
    version="v1",
):
    return ConsentRecord(
        consent_id=consent_id,
        account_id=account_id,
        purpose=purpose,
        consent_version=version,
        decision=decision,
        sequence=sequence,
    )

def inventory_entry(**overrides):
    values = {
        "resource_key": "profile.region",
        "store_kind": StoreKind.PERSISTENT,
        "purpose": "eligibility profile",
        "classification": DataClassification.L1,
        "persistent": True,
        "encryption_required": True,
        "retention_mode": RetentionMode.FINITE,
        "retention_policy_id": "profile-v1",
        "deletion_handler_id": "delete-profile-region-v1",
        "verification_test_id": "verify-profile-region-delete-v1",
        "legal_basis_or_requirement": "user-requested service",
        "backup_behavior": "erasure-ledger-reapplied",
        "log_egress_allowed": False,
        "ai_egress_allowed": False,
        "mcp_projection_allowed": False,
        "consent_purpose": ConsentPurpose.PROFILE_PERSISTENCE,
        "freshness_policy_id": "region-v1",
        "owner": "profile-service",
    }
    values.update(overrides)
    return DataInventoryEntry(**values)

class PrivacyRegistryContractTests(unittest.TestCase):

    def test_consent_append_preserves_history(self):
        ledger = ConsentLedger()

        first = append_consent(
            ledger,
            consent(
                "c1",
                ConsentPurpose.PROFILE_PERSISTENCE,
                sequence=1,
            ),
        )

        second = append_consent(
            first,
            consent(
                "c2",
                ConsentPurpose.PROFILE_PERSISTENCE,
                sequence=2,
                version="v2",
            ),
        )

        self.assertEqual(len(ledger.records), 0)
        self.assertEqual(len(first.records), 1)
        self.assertEqual(len(second.records), 2)

    def test_consent_sequence_must_increase(self):
        ledger = ConsentLedger(
            records=(
                consent(
                    "c1",
                    ConsentPurpose.PROFILE_PERSISTENCE,
                    sequence=2,
                ),
            )
        )

        with self.assertRaises(ValueError):
            append_consent(
                ledger,
                consent(
                    "c2",
                    ConsentPurpose.PROFILE_PERSISTENCE,
                    sequence=1,
                ),
            )

    def test_withdrawal_blocks_future_use(self):
        ledger = ConsentLedger()

        ledger = append_consent(
            ledger,
            consent(
                "c1",
                ConsentPurpose.SENSITIVE_DATA,
                sequence=1,
            ),
        )

        ledger = append_consent(
            ledger,
            consent(
                "c2",
                ConsentPurpose.SENSITIVE_DATA,
                decision=ConsentDecision.WITHDRAWN,
                sequence=2,
            ),
        )

        self.assertFalse(
            ledger.active_consent(
                "acct-1",
                ConsentPurpose.SENSITIVE_DATA,
            )
        )

    def test_inventory_requires_owner_and_freshness(self):
        with self.assertRaises(ValueError):
            inventory_entry(owner="")

        with self.assertRaises(ValueError):
            inventory_entry(freshness_policy_id="")

    def test_l3_persistent_schema_is_prohibited(self):
        with self.assertRaises(ValueError):
            inventory_entry(
                resource_key="secret.rrn",
                classification=DataClassification.L3,
                persistent=True,
                consent_purpose=ConsentPurpose.SENSITIVE_DATA,
            )

    def test_l2_persistence_without_active_sensitive_consent_denied(self):
        entry = inventory_entry(
            resource_key="profile.sensitive",
            classification=DataClassification.L2,
            persistent=True,
            consent_purpose=ConsentPurpose.SENSITIVE_DATA,
        )

        self.assertFalse(
            authorize_persistent_processing(
                entry,
                ConsentLedger(),
                "acct-1",
            )
        )

    def test_l2_persistence_with_active_sensitive_consent_allowed(self):
        entry = inventory_entry(
            resource_key="profile.sensitive",
            classification=DataClassification.L2,
            persistent=True,
            consent_purpose=ConsentPurpose.SENSITIVE_DATA,
        )

        ledger = ConsentLedger(
            records=(
                consent(
                    "c1",
                    ConsentPurpose.SENSITIVE_DATA,
                    sequence=1,
                ),
            )
        )

        self.assertTrue(
            authorize_persistent_processing(
                entry,
                ledger,
                "acct-1",
            )
        )

    def test_inventory_registry_rejects_duplicate_resource(self):
        with self.assertRaises(ValueError):
            InventoryRegistry(
                entries=(
                    inventory_entry(),
                    inventory_entry(),
                )
            )

    def test_inventory_registry_returns_registered_entry(self):
        entry = inventory_entry()
        registry = InventoryRegistry(entries=(entry,))
        self.assertIs(registry.get(entry.resource_key), entry)
        with self.assertRaises(LookupError):
            registry.get("unregistered-resource")

    def test_consent_ledger_constructor_rejects_out_of_order_records(self):
        first = consent("c1", ConsentPurpose.PROFILE_PERSISTENCE, sequence=1)
        second = consent("c2", ConsentPurpose.PROFILE_PERSISTENCE, sequence=2)
        self.assertEqual(ConsentLedger(records=(first, second)).records, (first, second))
        with self.assertRaises(ValueError):
            ConsentLedger(records=(second, first))
