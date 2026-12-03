# ADR 0002: The unit is a step; the answer is a chain of six links

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

Coverage is usually drawn as a matrix of techniques coloured by how many rules exist. That hides
the thing that matters: a rule existing somewhere does not mean a given asset sends the log the
rule reads.

## Decision

1. The unit of analysis is a **step**: a technique against an asset, optionally along one edge of
   a route.
2. Each step is answered by a chain of six links in a fixed order: exposed, emitted, collected,
   retained, detected, validated.
3. The first link that does not hold is the gap. Its position decides the kind of gap.
4. `emitted`, `collected` and `retained` are judged per asset and per data component. A step needs
   any one of its data components to get through.
5. `detected` requires a deployed detection for the technique, with the asset in its scope, that
   reads a component this asset's telemetry is collected for.
6. `detected` is judged on collected telemetry, not retained telemetry. All six states are
   reported even past the break, so a chain can read: held, held, held, absent, held, held.
7. A step may narrow the technique's components with `needs`.

## Alternatives rejected

- **A technique-by-tactic matrix coloured by rule count.** Rejected for the reason in the context.
- **Require every data component.** Rejected: the published reference lists alternatives, not a
  conjunction. Requiring all of them would mark almost everything as blind.
- **Stop computing at the break.** Rejected: knowing that a tested detection exists behind a
  retention gap changes what to fix.

## Consequences

- "Any one component" can flatter a step: one weak signal counts as emitted. `needs` exists so a
  dataset can be stricter. This is noted in docs/NEXT.md.
- The number of steps is what the dataset chooses to list. Koveraage does not enumerate techniques
  by itself.
