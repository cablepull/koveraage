---
name: koveraage-family
description: Use Koveraage together with Topoyaki (system maps), Whoamami (access and identity) and Tempora (forensic timelines) through shared ids and links. Use when a coverage question needs the system map or access routes, when an investigation hits missing evidence, or when building linked pages across the four tools.
---

# Koveraage with the rest of the family

Four tools, four questions, no shared code. They join on ids.

| Tool | Question | What Koveraage takes from it | What Koveraage gives back |
|---|---|---|---|
| Topoyaki | What is there, and how is it bounded? | asset ids, boundary ids, flow and step ids | which of those assets and steps would go unseen |
| Whoamami | Who can reach what? | edge ids, as a route's `ref` | whether a step along that route would be seen |
| Tempora | What happened, in what order? | nothing | evidence gaps: where telemetry was never there to find |

Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial License 1.0.0.

## The joins

- **Asset.** Use the Topoyaki entity id as the Koveraage asset `id`, and set `ref` to the same id.
  Reuse Topoyaki boundary ids so scopes mean the same thing in both.
- **Path.** A Topoyaki flow and a Koveraage path can share an id, and their steps can share ids.
  Topoyaki's `observedBy` says which feed saw a step that happened. Koveraage says whether a step
  would be seen if it happened. They can differ, and the difference is worth reporting.
- **Route.** A Koveraage route is one edge. Put the Whoamami edge id in `ref`. Choose the ring
  from who can start along it: `anonymous`, `external`, `workforce` or `privileged`.
- **Evidence gap.** Koveraage's Sources view exports gaps in the shape of Tempora's `gaps`
  records: `source`, `entity`, `reason`, `cause`. `t0` and `t1` are empty: set them to the case
  window before adding the records to a Tempora case.

## Links between pages

Put templates in `meta.pivots`:

```json
"pivots": [
  { "family": "topoyaki", "on": "asset", "label": "Open in Topoyaki", "template": "https://cablepull.github.io/topoyaki/app/#example=<id>&select={ref}" },
  { "family": "whoamami", "on": "route", "label": "Open in Whoamami", "template": "https://cablepull.github.io/whoamami/app/#example=<id>&select={ref}" }
]
```

To link into Koveraage from another tool:
`https://cablepull.github.io/koveraage/app/#example=<dataset id>&view=rings&select=<asset id>`.

## Working order

1. **Map first.** Build or load the Topoyaki dataset. Its entities and boundaries are the nouns.
2. **Access second.** From Whoamami, take the edges that let an attacker move, as routes.
3. **Coverage third.** In Koveraage, add the feeds for exposure, telemetry and detection, and the
   steps that matter. Read the gaps.
4. **During a case.** When Tempora shows a hole in a timeline, look the asset up in Koveraage. If
   the chain breaks at `emitted`, `collected` or `retained`, the hole was predictable, and the
   export gives the gap record. If the chain holds, the telemetry should exist: go and find it.

## Things to keep straight

- Each tool validates its own dataset. A shared id is a convention; nothing enforces it. In the
  Koveraage repository `tools/check-family.py` checks the examples.
- Technique ids can differ between tools if they pin different reference versions. Topoyaki's AI
  example pins an older ATLAS than Koveraage's; see Koveraage's `docs/VERIFICATION.md`.
- Tempora's examples do not use the family's four fictional companies, so there are no shared
  example ids with it.
- Never copy a finding from one tool into another tool's dataset as if a feed had said it. A
  Koveraage gap is an analysis, not a claim.
