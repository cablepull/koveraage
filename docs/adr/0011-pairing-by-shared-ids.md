# ADR 0011: Pairing with the family by shared ids and links, not shared code

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

Koveraage pairs with Topoyaki (assets and boundaries), Whoamami (routes) and Tempora (case events
and evidence gaps). Each family member must run alone.

## Decision

1. No code is shared with any family member.
2. An asset's `ref` is the id of the same thing in a system map. A route's `ref` is the id of the
   same edge in an access graph. The examples reuse Topoyaki's asset, boundary, flow and step ids
   and Whoamami's edge ids for the same four fictional companies.
3. `meta.pivots` holds link templates. Selecting an asset or a route with a `ref` offers a link
   that opens the other tool on that thing.
4. For Tempora, Koveraage exports its telemetry gaps in the shape of Tempora's `gaps` records
   (`source`, `entity`, `reason`, `cause`), with `t0` and `t1` left empty for the analyst:
   Koveraage has no case window.
5. A second skill, `skills/koveraage-family`, teaches a language model to use the tools together.

## Alternatives rejected

- **A shared core library.** Rejected: one member could then not change without the others.
- **Import Topoyaki or Whoamami datasets directly.** Rejected for this version: it would bind this
  contract to theirs. A converter can live outside all three.

## Consequences

- Shared ids are a convention that a script checks (`tools/check-family.py`), not something the
  contract enforces.
- Tempora's examples do not use the four companies, so there are no shared example ids with it.
