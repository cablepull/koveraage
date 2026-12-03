# ADR 0004: Claims, two vantage points, disagreement and decisions

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

No source is presumed perfect. The purpose is to reconcile what is seen from outside with what is
seen from inside, and the interesting cases are where they disagree.

## Decision

1. Every fact is a claim: subject, attribute, value, feed, time, and optional evidence carried
   through untouched.
2. Every feed has a vantage, `outside` or `inside`. An inventory record counts only from an
   inside feed. Exposure claims are kept under the vantage that made them.
3. For a yes or no attribute, each feed's newest claim is its answer. If feeds differ, the state
   is `disputed` and the disagreement is recorded with who said what and when.
4. A person may decide with an adjudication. The newest decision wins; the disagreement stays on
   record, marked decided.
5. Exposure accumulates: every ring any feed names counts.
6. The two reconciliation findings are computed per asset: seen outside and unknown inside; known
   inside and missed outside.
7. Provenance is exportable as one JSON document: feeds, every claim, every decision, every
   disagreement, and the gaps that came of them, stamped with the engine that produced it.

## Alternatives rejected

- **Rank sources by authority and pick a winner.** Rejected for this version: which of a rule
  catalogue and a SIEM export is right about deployment is exactly what a person should look at.
  Topoyaki's authority order by class solves a different problem.
- **Majority vote.** Rejected: feeds are not independent.

## Consequences

- A dispute stops a chain. That is deliberate: it is cheaper to resolve than to guess.
- Staleness is flagged, not acted on. An old claim still counts. See docs/NEXT.md.
