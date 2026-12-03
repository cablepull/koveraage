# Notes for the next version

Nothing on this page is decided. These are observations from building 0.1.0 and questions for the
author. A note becomes a feature only through an ADR.

## From the build

- **"Any one component" is generous.** A step counts as emitted if a single needed data component
  is present. A stricter mode, or a per-step count of how many of the needed components are
  present, would show thin coverage. `needs` is the only lever today.
- **Staleness is shown and not acted on.** A two-hundred-day-old asset register still counts as an
  inventory record. An option to treat stale claims as unknown would be honest and noisy.
- **No authority order between feeds.** Every disagreement is a dispute until a person decides.
  Topoyaki ranks sources by class per attribute; whether Koveraage should is open.
- **Validation is per detection, not per asset.** A passed test on one host validates the rule for
  every host that feeds it. Per-asset test results would be stricter.
- **The WebAssembly engine is slower than JavaScript at example size** because the dataset is
  serialised on every call. Keeping the parsed dataset inside the module between calls would fix
  that.
- **Large estates will crowd the rings.** Grouping by boundary, and collapsing assets whose chains
  are identical, are the obvious moves.
- **Exposure cannot be retracted.** Rings accumulate from every claim ever exported. A feed cannot
  say "no longer exposed" except by leaving the claim out of a newer export.
- **Paths are lists, not graphs.** `from` on a step is carried through and not drawn as branching.
- **No time dimension.** One dataset is one moment. Two datasets side by side would show drift.

## Pairing

- A converter from a Topoyaki or Whoamami dataset to a Koveraage skeleton (assets, boundaries,
  routes) would save most of the typing. It belongs outside all three repositories.
- Tempora's examples do not use the four fictional companies. A Tempora case for one of them would
  let an evidence gap in a case link back to the coverage gap that predicted it.

## Questions for the author

- Should a dispute stop the chain, or should the chain continue on the more pessimistic answer and
  flag the dispute?
- Are the kind and ring weights in ADR 0005 right? They are the most arguable numbers here.
- Should `unknownInside` require all three of no record, no owner and no telemetry, as now, or any
  one?
