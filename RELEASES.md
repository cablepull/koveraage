# Releases

Every feature Koveraage has released, by version, each version keyed to the commit that is that
release. A commit hash is the release: tags are not relied on, and the CDN serves any commit.

```
https://cdn.jsdelivr.net/gh/cablepull/koveraage@<commit>/dist/koveraage.js
```

To see any release running, open `https://cablepull.github.io/koveraage/examples/cdn.html?v=<version>`.
The machine-readable list is [`docs/releases.json`](docs/releases.json). Decisions behind the
features are in [`docs/adr/`](docs/adr/README.md). How to cut a release is in
[`docs/RELEASING.md`](docs/RELEASING.md).

| Version | Date | Commit | Licence | In one line |
|---|---|---|---|---|
| [0.1](#01-would-we-see-it) | 2026-12-03 | [`646c9af`](https://github.com/cablepull/koveraage/commit/646c9af4797e495bfae3bacc7f25a6e96795d47cd82c4eeb54d059594f39fbad) (0.1.1) | PolyForm Noncommercial 1.0.0 | The six-link chain per step, absence with proof, exposure rings on several axes, two vantage points reconciled, two engines, 2D and 3D |

---

## 0.1: would we see it

**0.1.1** (2026-12-03), commit `646c9af4797e495bfae3bacc7f25a6e96795d47cd82c4eeb54d059594f39fbad`. In the rings view, assets that are on no ring of the chosen axis are spread around a wider circle in the middle instead of piling up. No change to the contract or to the engines' answers; the engines report 0.1.1.

**0.1.0** (2026-12-03), commit `d0dd1c0129ecb1fb57faa495301d20893c8c4dbe2e07604511839758501391d3`. The first build.

**Contract and validation**
- Input contract `koveraage: "1"`: feeds, rings, boundaries, assets, routes, components,
  techniques, steps, paths, detections, claims, adjudications.
- A JSON schema generated from the engine's vocabulary.
- A validator in both engines that reports every problem at once, each with a path. Nothing is
  analysed until there are none.

**The analysis**
- The unit is a step: a technique against an asset, optionally along one edge of a route.
- Six links per step: exposed, emitted, collected, retained, detected, validated. The first that
  does not hold is the gap.
- Five link states: yes, no, unknown, disputed, blocked. Three kinds of proof: claim, silence,
  decision. Fourteen reasons.
- Absence with proof: a feed's silence counts only for what it declares in `speaksFor`, by
  attribute, scope, data component and ring. Otherwise the answer is "no feed could tell us", kept
  apart as a dataset gap and never shown as a finding.
- Eleven kinds, most serious first: unknownInside, silent, uncollected, unread, unretained,
  unproven, missedOutside, disputed, datasetGap, notExposed, covered.
- Two reconciliation findings per asset: seen from outside and unknown inside; known inside and
  missed by the outside view.
- Telemetry per asset and per data component. A detection counts for a step only if it reads a
  component that asset's telemetry is collected for.
- Detections with four rungs kept apart: declared, deployed, has fired, shown to fire under test.
  Test results age out after `validationDays`.
- Exposure as rings: nine core rings on two axes (network, access), extensible by a dataset with
  new rings and new axes. A route puts its target on a ring.
- Ranking: kind weight times ring weight.
- Paths: how many steps an attacker takes before any deployed detection reads one.
- Claims with two vantage points, newest claim per feed, disagreements recorded with who said what
  and when, decisions by people, staleness flagged.
- Provenance per subject, and a whole-dataset provenance export.

**Engines**
- Two engines with one interface: JavaScript (reference) and Rust compiled to WebAssembly, with no
  dependencies. A conformance suite: 10 fixtures, 199 requests, 398 checks, compared exactly.
- Automatic fallback to JavaScript. The engine in use is always shown, and can be switched by
  clicking it or with `&engine=javascript`.

**Views**
- Rings, in 3D: rings are exposure, height is how far the chain holds, an absent link is a wire
  frame. And its 2D form, with the six links as wedges.
- An attack path laid over the rings, dashed where no deployed detection reads the step.
- A choice of exposure axis, or the most exposed ring across all of them.
- Chains: every step and its six links, most serious first.
- Paths: each path as a row of chains.
- Detections: the four rungs, and which assets in scope do and do not send what each rule reads.
- Sources: feeds by vantage, what each speaks for, disagreements, rings.
- A side panel for any asset, step, detection or route: the chain explained link by link, outside
  and inside views side by side, and every claim behind it.
- One drawing rule for absence, used by every view.
- Extra views can be registered. The 3D form is a module loaded on demand.

**Exports**
- Gaps as CSV, the analysis as a Markdown brief, provenance as JSON, and evidence gaps in the
  shape of Tempora's `gaps` records.

**Distribution**
- No npm package. A release is a commit; CDN use is jsDelivr pinned to the full hash.
- `dist/koveraage.js` (both engines embedded), `dist/koveraage-3d.js`, `dist/koveraage-engine.wasm`
  and `dist/koveraage.html`, one page that runs from disk with no network.
- Deep links to a dataset, view, selection, 2D or 3D, axis, path and engine.
- A project site under `docs/`.

**Examples and names**
- Four simulated environments: Dashi Labs, Miso Mutual, Umami Assist, Tamago Water. 51 assets, 65
  steps, 24 detections, 395 claims. Asset, boundary, path and step ids are shared with Topoyaki's
  examples and route refs with Whoamami's, checked by a script.
- Technique and data component names copied by a tool from MITRE ATT&CK Enterprise 20.1, ATT&CK
  for ICS 20.1 and MITRE ATLAS 2026.11.

**Documentation**
- Eleven architecture decision records, UML in Mermaid, an ontology with a machine-readable copy
  generated from the code, the input contract, a guide for language models, `llms.txt`, two
  skills, a verification record, and notes for the next version.
