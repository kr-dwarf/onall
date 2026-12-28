import unittest

from app.security.erasure import (
    DeletionState,
    ExternalErasureState,
    ExternalProcessorErasure,
    deletion_completed,
    start_erasure,
    transition_erasure,
)

def processor(state, **overrides):
    values = {
        "processor_id": "processor-1",
        "state": state,
        "request_ref": None,
        "processor_receipt_ref": None,
        "verification_ref": None,
    }
    values.update(overrides)
    return ExternalProcessorErasure(**values)

class ErasureContractTests(unittest.TestCase):

    def test_deletion_starts_requested(self):
        case = start_erasure(
            case_id="erase-1",
            account_id="acct-1",
            evidence_ref="request-1",
        )

        self.assertEqual(
            case.state,
            DeletionState.DELETION_REQUESTED,
        )
        self.assertFalse(deletion_completed(case))

    def test_normal_lifecycle_reaches_completed_only_after_verified(self):
        case = start_erasure(
            "erase-1",
            "acct-1",
            "request",
        )
        case = transition_erasure(
            case,
            DeletionState.SERVICE_ISOLATED,
            "isolated",
        )
        case = transition_erasure(
            case,
            DeletionState.PURGE_IN_PROGRESS,
            "purging",
        )
        case = transition_erasure(
            case,
            DeletionState.PURGE_VERIFIED,
            "verified",
        )

        self.assertFalse(deletion_completed(case))

        case = transition_erasure(
            case,
            DeletionState.COMPLETED,
            "complete",
        )

        self.assertTrue(deletion_completed(case))

    def test_cannot_skip_directly_to_completed(self):
        case = start_erasure(
            "erase-1",
            "acct-1",
            "request",
        )

        with self.assertRaises(ValueError):
            transition_erasure(
                case,
                DeletionState.COMPLETED,
                "invalid",
            )

    def test_external_request_requires_request_reference(self):
        with self.assertRaises(ValueError):
            processor(
                ExternalErasureState.REQUESTED,
            )

    def test_external_verified_requires_independent_verification_ref(self):
        with self.assertRaises(ValueError):
            processor(
                ExternalErasureState.EXTERNAL_ERASURE_VERIFIED,
                request_ref="req-1",
                processor_receipt_ref="receipt-1",
            )

    def test_processor_reported_deleted_blocks_purge_verification(self):
        item = processor(
            ExternalErasureState.PROCESSOR_REPORTED_DELETED,
            request_ref="req-1",
            processor_receipt_ref="receipt-1",
        )

        case = start_erasure(
            "erase-1",
            "acct-1",
            "request",
        )
        case = transition_erasure(
            case,
            DeletionState.SERVICE_ISOLATED,
            "isolated",
        )
        case = transition_erasure(
            case,
            DeletionState.PURGE_IN_PROGRESS,
            "purging",
            external_processors=(item,),
        )
        case = transition_erasure(
            case,
            DeletionState.DOWNSTREAM_ERASURE_PENDING,
            "waiting",
        )

        with self.assertRaises(ValueError):
            transition_erasure(
                case,
                DeletionState.PURGE_VERIFIED,
                "invalid-verify",
            )

    def test_external_verified_allows_purge_verification(self):
        item = processor(
            ExternalErasureState.EXTERNAL_ERASURE_VERIFIED,
            request_ref="req-1",
            processor_receipt_ref="receipt-1",
            verification_ref="verify-1",
        )

        case = start_erasure(
            "erase-1",
            "acct-1",
            "request",
        )
        case = transition_erasure(
            case,
            DeletionState.SERVICE_ISOLATED,
            "isolated",
        )
        case = transition_erasure(
            case,
            DeletionState.PURGE_IN_PROGRESS,
            "purging",
            external_processors=(item,),
        )
        case = transition_erasure(
            case,
            DeletionState.DOWNSTREAM_ERASURE_PENDING,
            "waiting",
        )
        case = transition_erasure(
            case,
            DeletionState.PURGE_VERIFIED,
            "verified",
        )

        self.assertEqual(
            case.state,
            DeletionState.PURGE_VERIFIED,
        )

    def test_start_erasure_rejects_missing_evidence(self):
        with self.assertRaises(ValueError):
            start_erasure(case_id="case-1", account_id="account-1", evidence_ref="")
