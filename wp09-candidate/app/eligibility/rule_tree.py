from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Tuple, Union

from app.eligibility.unified_contract import EligibilityDecision


class RuleOperator(str, Enum):
    AND = "AND"
    OR = "OR"
    NOT = "NOT"


class Quantifier(str, Enum):
    ANY = "ANY"
    ALL = "ALL"
    NONE = "NONE"
    AT_LEAST = "AT_LEAST"
    AT_MOST = "AT_MOST"
    EXACTLY = "EXACTLY"


@dataclass(frozen=True)
class SubjectQuantifier:
    subject_set: str
    quantifier: Quantifier
    count: int = None

    def __post_init__(self):
        if not isinstance(self.subject_set, str):
            raise TypeError("subject_set must be a string")
        if not self.subject_set.strip():
            raise ValueError("subject_set must be non-empty")
        if not isinstance(self.quantifier, Quantifier):
            raise TypeError("quantifier must be Quantifier")

        counted = {
            Quantifier.AT_LEAST,
            Quantifier.AT_MOST,
            Quantifier.EXACTLY,
        }

        if self.quantifier in counted:
            if self.count is None:
                raise ValueError(
                    "counted quantifier requires count"
                )
            if self.count < 0:
                raise ValueError(
                    "quantifier count must be non-negative"
                )
        elif self.count is not None:
            raise ValueError(
                "non-counted quantifier must not carry count"
            )


@dataclass(frozen=True)
class RuleLeaf:
    rule_id: str
    decision: EligibilityDecision

    def __post_init__(self):
        if not isinstance(self.rule_id, str):
            raise TypeError("rule_id must be a string")
        if not self.rule_id.strip():
            raise ValueError("rule_id must be non-empty")
        if not isinstance(self.decision, EligibilityDecision):
            raise TypeError("decision must be EligibilityDecision")


RuleExpression = Union["RuleLeaf", "RuleNode"]


@dataclass(frozen=True)
class RuleNode:
    operator: RuleOperator
    children: Tuple[RuleExpression, ...]

    def __post_init__(self):
        if not isinstance(self.operator, RuleOperator):
            raise TypeError("operator must be RuleOperator")
        for child in self.children:
            if not isinstance(child, (RuleLeaf, RuleNode)):
                raise TypeError(
                    "children must contain only rule expressions"
                )

        if self.operator is RuleOperator.NOT:
            if len(self.children) != 1:
                raise ValueError(
                    "NOT requires exactly one child"
                )
        elif not self.children:
            raise ValueError(
                "AND/OR require at least one child"
            )


@dataclass(frozen=True)
class RuleTreeResult:
    decision: EligibilityDecision
    evaluated_rule_ids: Tuple[str, ...]
    skipped_rule_ids: Tuple[str, ...]


def _leaf_ids(expression):
    if isinstance(expression, RuleLeaf):
        return (expression.rule_id,)

    result = []
    for child in expression.children:
        result.extend(_leaf_ids(child))
    return tuple(result)


def evaluate_rule_tree(expression):
    if not isinstance(expression, (RuleLeaf, RuleNode)):
        raise TypeError("expression must be a rule expression")

    evaluated = []
    skipped = []

    def visit(node):
        if isinstance(node, RuleLeaf):
            evaluated.append(node.rule_id)
            return node.decision

        if node.operator is RuleOperator.NOT:
            value = visit(node.children[0])
            if value is EligibilityDecision.MATCH:
                return EligibilityDecision.NO_MATCH
            if value is EligibilityDecision.NO_MATCH:
                return EligibilityDecision.MATCH
            return EligibilityDecision.UNKNOWN

        if node.operator is RuleOperator.AND:
            saw_unknown = False

            for index, child in enumerate(node.children):
                value = visit(child)

                if value is EligibilityDecision.NO_MATCH:
                    for remaining in node.children[index + 1:]:
                        skipped.extend(_leaf_ids(remaining))
                    return EligibilityDecision.NO_MATCH

                if value is EligibilityDecision.UNKNOWN:
                    saw_unknown = True

            if saw_unknown:
                return EligibilityDecision.UNKNOWN
            return EligibilityDecision.MATCH

        if node.operator is RuleOperator.OR:
            saw_unknown = False

            for index, child in enumerate(node.children):
                value = visit(child)

                if value is EligibilityDecision.MATCH:
                    for remaining in node.children[index + 1:]:
                        skipped.extend(_leaf_ids(remaining))
                    return EligibilityDecision.MATCH

                if value is EligibilityDecision.UNKNOWN:
                    saw_unknown = True

            if saw_unknown:
                return EligibilityDecision.UNKNOWN
            return EligibilityDecision.NO_MATCH

        raise ValueError("unsupported rule operator")

    decision = visit(expression)

    return RuleTreeResult(
        decision=decision,
        evaluated_rule_ids=tuple(evaluated),
        skipped_rule_ids=tuple(skipped),
    )
