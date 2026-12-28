import unittest

from dataclasses import FrozenInstanceError

from app.security.erasure_policy import (
    ErasureDependencyKind,
    ErasurePolicy,
    ErasurePolicyDependency,
    ErasureRevalidationRequirement,
    ErasureRevalidationState,
    newly_discovered_dependencies,
    require_revalidation,
)

class ErasurePolicyContractTests(unittest.TestCase):
    def dep(self, kind, value):
        return ErasurePolicyDependency(kind, value)

    def test_policy_version_must_be_nonempty(self):
        with self.assertRaises(ValueError):
            ErasurePolicy(version=" ")

    def test_same_version_cannot_change_dependencies(self):
        old = ErasurePolicy("v1", (self.dep(ErasureDependencyKind.STORE, "a"),))
        new = ErasurePolicy("v1", (self.dep(ErasureDependencyKind.STORE, "b"),))
        with self.assertRaises(ValueError):
            newly_discovered_dependencies(old, new)

    def test_new_store_and_processor_are_discovered(self):
        old = ErasurePolicy("v1")
        store = self.dep(ErasureDependencyKind.STORE, "profile_db")
        processor = self.dep(ErasureDependencyKind.PROCESSOR, "provider-x")
        new = ErasurePolicy("v2", (store, processor))
        self.assertEqual(
            newly_discovered_dependencies(old, new),
            (processor, store),
        )

    def test_impacted_case_becomes_revalidation_required(self):
        store = self.dep(ErasureDependencyKind.STORE, "forgotten-store")
        old = ErasurePolicy("v1")
        new = ErasurePolicy("v2", (store,))
        result = require_revalidation(
            case_id="erase-1",
            previous=old,
            current=new,
            impacted_dependencies=(store,),
        )
        self.assertEqual(len(result), 1)
        self.assertIs(
            result[0].state,
            ErasureRevalidationState.REVALIDATION_REQUIRED,
        )
        self.assertEqual(result[0].prior_policy_version, "v1")
        self.assertEqual(result[0].current_policy_version, "v2")

    def test_non_new_dependency_cannot_be_marked_impacted(self):
        store = self.dep(ErasureDependencyKind.STORE, "existing-store")
        old = ErasurePolicy("v1", (store,))
        new = ErasurePolicy("v2", (store,))
        with self.assertRaises(ValueError):
            require_revalidation(
                case_id="erase-1",
                previous=old,
                current=new,
                impacted_dependencies=(store,),
            )

    def test_revalidation_requirement_is_immutable(self):
        store = self.dep(ErasureDependencyKind.STORE, "new-store")
        item = require_revalidation(
            case_id="erase-1",
            previous=ErasurePolicy("v1"),
            current=ErasurePolicy("v2", (store,)),
            impacted_dependencies=(store,),
        )[0]
        with self.assertRaises(FrozenInstanceError):
            item.current_policy_version = "v3"

    def test_revalidation_requirement_rejects_unchanged_policy_version(self):
        store = self.dep(ErasureDependencyKind.STORE, "fixture-store")
        with self.assertRaisesRegex(ValueError, "revalidation requires a new policy version"):
            ErasureRevalidationRequirement("fixture-case", "v1", "v1", store)
