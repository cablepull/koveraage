# ADR 0006: Declared, deployed, fired and tested are kept apart

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

"We have a detection for that" can mean four different things, and coverage reports usually fold
them into one cell.

## Decision

1. A detection has four separate attributes, each with its own claims and its own sources:
   `declared`, `deployed`, `fired`, `tested`.
2. The `detected` link needs `deployed`. Declared alone breaks the chain with the reason
   `notDeployed`.
3. The `validated` link needs a `tested` claim of `pass` no older than `meta.validationDays`.
   The newest test result wins, whichever feed it came from.
4. `fired` never substitutes for a test. It is shown, and lowers the score of an unproven gap.
5. Validation is a property of the detection, not of each asset: a test proves the rule's logic.
   Whether a given asset feeds the rule is the business of the earlier links.

## Alternatives rejected

- **One maturity level per detection.** Rejected: a rule can have fired and never been deployed
  where a given asset's logs land.
- **Count "has fired" as validation.** Rejected: a rule that fires on something is not a rule
  shown to fire on this technique.

## Consequences

- An environment with no test-result feed shows no step as covered. The Tamago Water example is
  built to show this as a dataset gap, not as a finding.
