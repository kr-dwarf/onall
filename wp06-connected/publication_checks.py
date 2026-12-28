"""Checks backing workspace publication in the isolated runtime."""

import json
from dataclasses import dataclass
from typing import Optional

from app.eligibility.publication_gate import PublicationCheckKind as Kind, PublicationGateCheck
from app.eligibility.unified_contract import EligibilityDecision
from app.security.evidence_controls import GateStatus
from assessment import FACT_VALUES, assess, fingerprint, program_rules

RULE_SOURCE_VERSION = "synthetic-v1"


@dataclass(frozen=True)
class PublicationEvidence:
    program: Optional[dict]
    profile_id: Optional[str]
    decision: Optional[EligibilityDecision]
    evaluated_rules: Optional[tuple]
    records: Optional[dict]
    expected_snapshot: Optional[str]
    current_snapshot: Optional[str]
    expected_integrity: Optional[str]
    stored_basis: Optional[str]


def missing(kind):
    return PublicationGateCheck(kind, GateStatus.UNKNOWN, f"missing:{kind.value.lower()}")


def compared(kind, agrees, reference):
    return PublicationGateCheck(kind, GateStatus.PASS if agrees else GateStatus.FAIL, fingerprint(reference))


def decision_check(evidence):
    kind = Kind.DECISION
    if evidence.program is None or not evidence.profile_id or evidence.decision is None or evidence.records is None:
        return missing(kind)
    facts = {name: record.get("value") for name, record in evidence.records.items()}
    if any(facts.get(fact) not in FACT_VALUES.get(fact, ()) for fact, _ in program_rules(evidence.program)):
        return missing(kind)
    result, _, _ = assess(evidence.program, evidence.profile_id, facts)
    agrees = result.decision is evidence.decision is EligibilityDecision.MATCH
    return compared(kind, agrees, (evidence.decision.value, result.decision.value))


def evaluation_trace_check(evidence):
    kind = Kind.EVALUATION_TRACE
    if evidence.program is None or evidence.evaluated_rules is None:
        return missing(kind)
    expected = tuple(fact for fact, _ in program_rules(evidence.program))
    if not expected and evidence.program.get("unrestricted") is True:
        expected = ("unrestricted-fixture",)
    return compared(kind, bool(expected) and evidence.evaluated_rules == expected, (expected, evidence.evaluated_rules))


def fact_resolution_check(evidence):
    kind = Kind.FACT_RESOLUTION_TRACE
    if evidence.program is None or evidence.evaluated_rules is None:
        return missing(kind)
    rules = dict(program_rules(evidence.program))
    if not rules and evidence.program.get("unrestricted") is True and evidence.evaluated_rules == ("unrestricted-fixture",):
        return compared(kind, True, "no-required-facts")
    if evidence.records is None:
        return missing(kind)
    if not evidence.evaluated_rules or any(fact not in rules for fact in evidence.evaluated_rules):
        return compared(kind, False, evidence.evaluated_rules)
    records = {fact: evidence.records.get(fact, {}) for fact in evidence.evaluated_rules}
    if any(not record.get("value") or not record.get("source") for record in records.values()):
        return missing(kind)
    matches = all(record["value"] in rules[fact] and isinstance(record["source"], str)
                  and bool(record["source"].strip()) for fact, record in records.items())
    return compared(kind, matches, records)


def provenance_check(evidence):
    kind = Kind.PROVENANCE
    provenance = evidence.program.get("rule_source") if evidence.program is not None else None
    if not isinstance(provenance, dict) or not provenance.get("rule_version") or not provenance.get("basis"):
        return missing(kind)
    version, basis = provenance["rule_version"], provenance["basis"]
    return compared(kind, version == RULE_SOURCE_VERSION and isinstance(basis, str) and bool(basis.strip()),
                    (version, basis))


def dependency_snapshot_check(evidence):
    kind = Kind.DEPENDENCY_SNAPSHOT
    if not evidence.expected_snapshot or not evidence.current_snapshot:
        return missing(kind)
    return compared(kind, evidence.expected_snapshot == evidence.current_snapshot,
                    (evidence.expected_snapshot, evidence.current_snapshot))


def integrity_check(evidence):
    kind = Kind.INTEGRITY_HASH
    if not evidence.expected_integrity or evidence.stored_basis is None:
        return missing(kind)
    try:
        actual = fingerprint(json.loads(evidence.stored_basis))
    except (TypeError, ValueError):
        return compared(kind, False, "invalid-basis-json")
    return compared(kind, evidence.expected_integrity == actual, (evidence.expected_integrity, actual))


def publication_checks(evidence):
    return (
        decision_check(evidence),
        evaluation_trace_check(evidence),
        fact_resolution_check(evidence),
        provenance_check(evidence),
        dependency_snapshot_check(evidence),
        integrity_check(evidence),
    )
