# ADR 0005: Exposure as rings on several axes, and how gaps are ranked

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

Exposure is not only the internet. Reachable from a vendor connection, from a compromised
workstation, or along an access route all count. The author chose a fixed core set of rings that a
dataset may extend, and allowed rings to be multi-dimensional.

## Decision

1. Exposure is a set of **rings**. Each ring belongs to one **axis** and has a rank; rank 0 is the
   most exposed ring of its axis.
2. Nine core rings on two axes are always present: `network` (internet, partner, foothold,
   internal, isolated) and `access` (anonymous, external, workforce, privileged).
3. A dataset may add rings, add axes, and redefine a core ring by id.
4. An asset may sit on several rings on several axes. A route puts its target on the route's ring.
5. A step's ring is the most exposed ring the asset is on, by rank, across all axes.
6. A gap's score is `kind weight × ring weight`. Kind weights: unknownInside 10, silent 8,
   uncollected 7, unread 6, unretained 5, unproven 4, missedOutside 3, disputed 2. Ring weights by
   rank: 5, 4, 3, 2, 1, and 1 beyond rank 4. An unproven detection that has fired loses one ring
   weight.
7. Gaps sort by score, then kind, then id.

## Alternatives rejected

- **One linear ladder of rings.** Rejected: "anyone on the internet" and "anyone who can steer the
  agent" are both maximal exposure and neither is a rung of the other.
- **Rings entirely declared by the dataset.** Rejected by the author: datasets would not rank
  alike.
- **Lexicographic ranking, kind first.** Rejected: an untested detection on the internet ring
  would always sit below a silent host in an isolated segment.
- **A risk score with likelihood and impact.** Rejected: the dataset holds neither.

## Consequences

- Ranks on different axes are compared as plain numbers. A dataset that adds an axis is asserting
  that its rank 0 is as exposed as the internet. That is the author's call per dataset.
- The weights are a judgement, written down here so they can be argued with. The score ranks gaps
  inside one dataset and means nothing across datasets.
