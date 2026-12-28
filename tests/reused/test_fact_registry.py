import unittest

from app.domain.fact_registry import (
    AmbiguousTaxonomyMappingError,
    FactDefinition,
    FactRegistry,
    FactValueType,
    ReferencePeriodKind,
    Taxonomy,
    TaxonomyEntry,
    TaxonomyMappingCandidate,
    TaxonomyRef,
    resolve_unambiguous_taxonomy_mapping,
)

from app.domain.facts import DataClassification

def age_definition(version="1"):
    return FactDefinition(
        fact_key="personal.age",
        version=version,
        semantic_name="Age",
        description="Age under the declared reference semantics.",
        value_type=FactValueType.INTEGER,
        classification=DataClassification.L1,
        reference_period_kind=ReferencePeriodKind.POINT_IN_TIME,
        inclusion_rules=("completed years",),
        exclusion_rules=("Korean age",),
        unit="years",
    )

class FactRegistryContractTests(unittest.TestCase):

    def test_definition_lookup_requires_explicit_version(self):
        registry = FactRegistry(
            definitions=(
                age_definition("1"),
                age_definition("2"),
            )
        )

        with self.assertRaises(ValueError):
            registry.get("personal.age", "")

    def test_duplicate_definition_version_is_rejected(self):
        with self.assertRaises(ValueError):
            FactRegistry(
                definitions=(
                    age_definition("1"),
                    age_definition("1"),
                )
            )

    def test_enum_definition_requires_taxonomy(self):
        with self.assertRaises(ValueError):
            FactDefinition(
                fact_key="business.stage",
                version="1",
                semantic_name="Business stage",
                description="Business lifecycle stage.",
                value_type=FactValueType.ENUM,
                classification=DataClassification.L1,
                reference_period_kind=ReferencePeriodKind.POINT_IN_TIME,
                inclusion_rules=(),
                exclusion_rules=(),
            )

    def test_taxonomy_codes_are_unique_within_version(self):
        with self.assertRaises(ValueError):
            Taxonomy(
                ref=TaxonomyRef(
                    taxonomy_key="business.stage",
                    version="1",
                ),
                entries=(
                    TaxonomyEntry("PRE", "Pre-startup"),
                    TaxonomyEntry("PRE", "Duplicate"),
                ),
            )

    def test_taxonomy_lookup_is_version_bound(self):
        taxonomy = Taxonomy(
            ref=TaxonomyRef(
                taxonomy_key="business.stage",
                version="2",
            ),
            entries=(
                TaxonomyEntry("PRE", "Pre-startup"),
                TaxonomyEntry("OPEN", "Operating"),
            ),
        )

        self.assertEqual(taxonomy.ref.version, "2")
        self.assertEqual(
            taxonomy.get("OPEN").label,
            "Operating",
        )

    def test_unambiguous_mapping_can_resolve(self):
        result = resolve_unambiguous_taxonomy_mapping(
            "OLD_A",
            (
                TaxonomyMappingCandidate(
                    source_code="OLD_A",
                    target_code="NEW_A",
                    rationale="semantic identity",
                ),
            ),
        )

        self.assertEqual(result, "NEW_A")

    def test_ambiguous_mapping_blocks_automatic_migration(self):
        with self.assertRaises(AmbiguousTaxonomyMappingError):
            resolve_unambiguous_taxonomy_mapping(
                "OLD_A",
                (
                    TaxonomyMappingCandidate(
                        source_code="OLD_A",
                        target_code="NEW_A",
                        rationale="candidate one",
                    ),
                    TaxonomyMappingCandidate(
                        source_code="OLD_A",
                        target_code="NEW_B",
                        rationale="candidate two",
                    ),
                ),
            )

    def test_missing_mapping_does_not_guess(self):
        with self.assertRaises(LookupError):
            resolve_unambiguous_taxonomy_mapping(
                "UNKNOWN",
                (),
            )
