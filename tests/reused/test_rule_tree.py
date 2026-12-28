import unittest

from app.eligibility.rule_tree import (
    RuleLeaf,
    RuleNode,
    RuleOperator,
    evaluate_rule_tree,
)

from app.eligibility.unified_contract import EligibilityDecision

M = EligibilityDecision.MATCH

N = EligibilityDecision.NO_MATCH

U = EligibilityDecision.UNKNOWN

def leaf(name, decision):
    return RuleLeaf(name, decision)

class RuleTreeContractTests(unittest.TestCase):

    def test_invalid_root_expression_is_rejected(self):
        with self.assertRaises(TypeError):
            evaluate_rule_tree("not-a-rule-expression")

    def test_and_truth_table_decisiveness(self):
        cases = (
            ((M, M), M),
            ((M, U), U),
            ((U, U), U),
            ((M, N), N),
            ((U, N), N),
        )

        for values, expected in cases:
            tree = RuleNode(
                RuleOperator.AND,
                tuple(
                    leaf("r{}".format(i), value)
                    for i, value in enumerate(values)
                ),
            )
            self.assertEqual(
                evaluate_rule_tree(tree).decision,
                expected,
            )

    def test_or_truth_table_decisiveness(self):
        cases = (
            ((N, N), N),
            ((N, U), U),
            ((U, U), U),
            ((N, M), M),
            ((U, M), M),
        )

        for values, expected in cases:
            tree = RuleNode(
                RuleOperator.OR,
                tuple(
                    leaf("r{}".format(i), value)
                    for i, value in enumerate(values)
                ),
            )
            self.assertEqual(
                evaluate_rule_tree(tree).decision,
                expected,
            )

    def test_not_truth_table(self):
        self.assertEqual(
            evaluate_rule_tree(
                RuleNode(
                    RuleOperator.NOT,
                    (leaf("a", M),),
                )
            ).decision,
            N,
        )
        self.assertEqual(
            evaluate_rule_tree(
                RuleNode(
                    RuleOperator.NOT,
                    (leaf("a", N),),
                )
            ).decision,
            M,
        )
        self.assertEqual(
            evaluate_rule_tree(
                RuleNode(
                    RuleOperator.NOT,
                    (leaf("a", U),),
                )
            ).decision,
            U,
        )
