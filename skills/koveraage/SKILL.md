---
name: koveraage
description: Build a Koveraage dataset from attack-surface, telemetry and detection exports, and read its analysis correctly. Use when asked "would we see it?", for detection or telemetry coverage of specific assets, for blind spots, for exposed assets with no telemetry, or to turn tool exports into a Koveraage page.
---

# Koveraage

Koveraage answers one question per step an attacker could take: **would we see it?** It reconciles
what is reachable (outside in) with what is observed (inside out) and shows the first place the
line between them breaks. It is a front end. It reads one JSON dataset and collects nothing.

Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial License 1.0.0. There is no npm package.

## Before you write anything

1. Read `docs/LLM-GUIDE.md`, then `docs/INPUT-CONTRACT.md`. The vocabulary is in
   `docs/ontology.json`, generated from the code.
2. Take the release commit from `docs/releases.json`. Pin the full hash.
3. Find out which exports actually exist. Every fact in the dataset needs a feed that said it.

## The model in six lines

- A **claim** is one feed saying one thing about one subject at one time.
- A **feed** has a vantage: `outside` (what can be reached) or `inside` (what is known and observed).
- A **step** is a technique against an asset, optionally along a route.
- Each step has six links: `exposed`, `emitted`, `collected`, `retained`, `detected`, `validated`.
- Each link is `yes`, `no`, `unknown`, `disputed` or `blocked`.
- The first link that is not `yes` is the gap.

## The rule you must not break

**Absence needs proof.** `no` means a source shows the absence: an explicit claim, or silence from
a feed that declares in `speaksFor` that it would list the thing. `unknown` means no feed could
tell us. `unknown` is a gap in the dataset and is reported as a missing input, never as a finding
about the environment.

When you write `speaksFor`, be conservative. A sensor console that covers the datacenter speaks
for `emits` in the datacenter boundary, for the components that sensor produces, and for nothing
else. If you are unsure whether an export is complete, leave `speaksFor` out and accept the
`unknown`.

## Mapping exports to the contract

| You have | It becomes |
|---|---|
| External attack surface results | a feed with `vantage: "outside"`, class `attackSurface`; `exposure` claims; `speaksFor` exposure limited to the rings it can see |
| A CMDB, cloud inventory or asset register | an inside feed; `exists` and `owner` claims; `speaksFor` those only if the inventory is meant to be complete |
| Firewall or cloud network configuration | an inside feed; `exposure` claims |
| An access graph (Whoamami) | `routes`, each with the edge id as `ref` |
| Sensor or agent inventory | an inside feed, class `runtimeSensor`; `emits:<component>` claims per asset |
| Logging configuration | `emits:<component>` claims for what is switched on |
| SIEM or pipeline onboarding | class `eventStore`; `collects:<component>` and `retains:<component>` claims per asset |
| Detection catalogue | `detections`, with `declared`, `deployed`, `fired` claims |
| Purple-team, simulation or unit-test results | class `detectionTest`; `tested` claims with the time the test ran |

Handle classes of source, not vendors. Never put a vendor-specific field in the dataset.

## Names

Technique and data component names come from the published reference. Copy them from the reference
file; do not write them from memory. In ATT&CK 20.1 data sources are deprecated: use data
components (`DC` ids). `tools/reference.py` shows how the examples do it. If a technique has no
published component, give the step its own `needs` and mark those components
`"source": "dataset"`.

## Check, then read

```js
Koveraage.engineJS.validate(dataset)   // every problem, each with a path; fix all of them
var A = Koveraage.engineJS.analyze(dataset)
A.gaps          // findings, most serious first
A.datasetGaps   // where no feed could tell us
A.steps         // each with links[6]
A.disagreements // who said what and when
Koveraage.text.brief(A, dataset.meta, 'JavaScript')   // the analysis as Markdown
```

## Reporting

- Lead with `unknownInside` gaps: exposed, and nobody inside knows it exists.
- For each gap give the asset, the ring, the broken link, the reason, and the feeds that prove it.
- Say how a `no` was proven: a claim, or silence from a named feed.
- Keep "declared", "deployed", "has fired" and "passed a test" as four different statements.
- List dataset gaps separately, as inputs to obtain.
- Do not compare scores across datasets. Do not call a covered step impossible to miss.

## A page for someone to open

```html
<div id="app" style="height:100vh"></div>
<script src="https://cdn.jsdelivr.net/gh/cablepull/koveraage@<full-commit-hash>/dist/koveraage.js"></script>
<script>Koveraage.start(document.getElementById('app'), { datasets: [{ title: 'Title', data: DATASET }] });</script>
```

Deep link to what matters: `#view=rings&select=<gap or asset id>&path=<path id>`. For a page that
must work offline, start from `dist/koveraage.html`.
