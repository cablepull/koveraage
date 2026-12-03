# ADR 0008: Two engines, one interface, one conformance suite

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The family ships a JavaScript reference engine and a Rust engine compiled to WebAssembly that give
the same answers, with automatic fallback and the engine in use always shown.

## Decision

1. The **engine** is pure computation: validation, analysis, provenance. No DOM, no state between
   calls. The **shell** draws what the engine returns and decides nothing about coverage.
2. `src/engine.js` is the reference. `wasm/src/lib.rs` mirrors it function for function and in the
   same order of evaluation, because that order decides the order of the disagreements list.
3. Both expose `run({ op, dataset, ... })` with `op` one of `none`, `validate`, `analyze`,
   `provenance`.
4. The Rust engine has no dependencies, including its JSON reader, and is built for
   `wasm32-unknown-unknown` with no bindings generator.
5. One conformance suite runs every operation over the four examples and six fixtures on both
   engines and compares exactly, against each other and against recorded answers.
6. Every number an engine computes is a whole number, and timestamps are parsed by the engines'
   own code, so there is no floating-point or date-library difference to reconcile.
7. Sorting follows JavaScript string order in both engines.
8. The page tries WebAssembly first and falls back to JavaScript by itself. The header always
   names the engine in use and its version; exports carry it. With both loaded, clicking the
   engine name switches between them.

## Alternatives rejected

- **WebAssembly only.** Rejected: a hard failure wherever the module cannot load, such as under a
  strict content security policy.
- **JavaScript only.** Rejected: both builds are a stated requirement.
- **wasm-bindgen.** Rejected: a dependency, and generated glue to license and audit.

## Consequences

- Every change lands twice. The suite is what makes that safe.
- Measured at the size of the examples, the WebAssembly engine is slower than JavaScript, because
  each call serialises the dataset across the boundary (docs/VERIFICATION.md). Its value today is
  parity and a second implementation that catches mistakes in the first, not speed.
