"""Evaluate the shared synthetic rules without a database connection."""

import json
from hashlib import sha256

from app.eligibility.rule_tree import RuleLeaf, RuleNode, RuleOperator, evaluate_rule_tree
from app.eligibility.unified_contract import EligibilityDecision
from catalog import load_catalog

RULE_LABELS = {
    "region": "지역", "age": "연령대", "business": "사업자등록", "employment": "구직 상태",
    "income_asset": "소득·자산", "home_ownership": "주택 보유",
}


catalogue = load_catalog()
FACT_VALUES = {**catalogue["factValues"], "age": tuple(catalogue["ageGroups"])}


def fingerprint(value):
    return sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def program_rules(program):
    base = [("region", program["regions"]), ("age", program["ages"])]
    return [(key, values) for key, values in base if values] + [
        (rule["fact"], rule["values"]) for rule in program["rules"] if rule["values"]
    ]


def assess(program, profile_id, facts):
    rules = program_rules(program)
    leaves = []
    items = []
    for key, allowed in rules:
        value = facts.get(key)
        decision = EligibilityDecision.UNKNOWN if value not in FACT_VALUES.get(key, ()) else (
            EligibilityDecision.MATCH if value in allowed else EligibilityDecision.NO_MATCH
        )
        leaves.append(RuleLeaf(key, decision))
        items.append({"label": RULE_LABELS[key], "status": decision.value})
    if leaves:
        expression = RuleNode(RuleOperator.AND, tuple(leaves))
    elif program.get("unrestricted") is True:
        expression = RuleLeaf("unrestricted-fixture", EligibilityDecision.MATCH)
        items.append({"label": "적용 조건", "status": "범위 전체"})
    else:
        expression = RuleLeaf("unconfirmed-fixture", EligibilityDecision.UNKNOWN)
        items.append({"label": "적용 조건", "status": EligibilityDecision.UNKNOWN.value})
    basis = {
        "context_id": fingerprint([profile_id, facts]),
        "snapshot_hash": fingerprint(program),
        "rules_hash": fingerprint(rules),
    }
    return evaluate_rule_tree(expression), items, basis
