# ADR 0003: Absence needs proof: feeds declare what they speak for

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

"The sensor reports nothing" is a finding. "No feed could tell us" is a gap in the dataset. A tool
that shows the second as the first invents findings, and one that shows the first as the second
hides them.

## Decision

1. A feed lists what it **speaks for**: an attribute, a scope of assets, and optionally the data
   components or rings. That is a statement that the export is complete for those.
2. A link is `no` only when a claim says so (`proof: claim`), when a feed that speaks for it
   lists nothing (`proof: silence`), or when a person decided (`proof: decision`).
3. Otherwise a missing claim is `unknown`. A chain that stops at `unknown` is a **dataset gap**:
   listed apart, scored zero, drawn hatched, and never counted as a finding.
4. A combined link is `no` only if every part is proven absent. One unknown part makes it unknown.
5. Every `no` carries the feeds that prove it.

## Alternatives rejected

- **Closed world: no claim means no.** Rejected: it is the error in the context.
- **Open world: only explicit negative claims count.** Rejected: inventories do not export the
  things they do not contain. Almost nothing could ever be shown absent.
- **Infer completeness from the feed's class.** Rejected: whether a sensor console covers the
  backup network is a fact about a deployment, not about sensor consoles.

## Consequences

- `speaksFor` is the most consequential field in the contract and the easiest to overstate. The
  guide tells authors to leave it out when unsure.
- Datasets with thin `speaksFor` produce many dataset gaps. That is the correct picture.
