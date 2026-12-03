# Guide for language models

Read this before producing a Koveraage dataset or reading a Koveraage analysis. It is the short
form of [INPUT-CONTRACT.md](INPUT-CONTRACT.md) and [ONTOLOGY.md](ONTOLOGY.md).

## What you are making

One JSON object. Koveraage will not fetch, scan or query anything. Every fact in the object is a
claim with a feed and a timestamp. If you cannot name the feed that said something, leave it out.

## Build it in this order

1. `feeds`: one per export you actually have. Set `vantage` honestly: `outside` only for tools
   that look from where an attacker stands.
2. `speaksFor` on each feed: only what that export is complete for. This is the field that
   separates "the sensor reports nothing" from "no feed could tell us". When unsure, leave it out.
3. `assets`, with `boundary` so scopes resolve. Include assets only an outside feed saw.
4. `claims` for `exists`, `owner`, `exposure`.
5. `components` and `techniques`, with names copied from the published reference.
6. `claims` for `emits:<component>`, `collects:<component>`, `retains:<component>`, per asset.
7. `detections`, then claims for `declared`, `deployed`, `fired`, `tested`.
8. `steps`: one per technique against an asset that matters. `paths` if order matters.
9. Run the validator. Fix every problem it lists. Then analyse.

## Check your work

```js
var problems = Koveraage.engineJS.validate(dataset);   // [] when the dataset is valid
var A = Koveraage.engineJS.analyze(dataset);           // A.ok, A.gaps, A.datasetGaps, A.steps ...
```

## Reading the result

- `A.gaps` is sorted most serious first. Each has `kind`, `asset`, `step`, `link`, `reason`,
  `proof`, `ring`, `score`, `feeds`.
- `A.datasetGaps` are places the dataset cannot answer. Report them as missing inputs. Never as
  findings.
- `A.steps[i].links` is the chain: six entries, each with `state`, `proof`, `reason`, `feeds`.
- `A.disagreements` lists who said what and when, wherever feeds differ.
- `Koveraage.text.brief(A, dataset.meta, engineName)` gives the whole analysis as Markdown.

## Say it correctly

| The analysis says | Say | Do not say |
|---|---|---|
| `state: "no"`, `proof: "claim"` | "The sensor inventory reports no agent on this host." | "There may be no agent." |
| `state: "no"`, `proof: "silence"` | "The sensor inventory covers this network and does not list this host." | "The host has no agent." (it is inferred from silence; name the feed) |
| `state: "unknown"` | "No feed in the dataset covers this." | "There is no telemetry." |
| `kind: "unproven"`, `fired: true` | "The rule has fired in production and has never passed a test." | "The rule works." |
| `kind: "covered"` | "Every link holds, through a tested detection." | "This cannot happen unseen." |

## Deep links

`…/app/#example=<dataset id>&view=<rings|chains|paths|detections|sources>&select=<id>&mode=2d&axis=<axis>&path=<path id>&engine=javascript`

`select` takes an asset, step, detection, route or gap id.

## A page of your own

```html
<div id="app" style="height:100vh"></div>
<script src="https://cdn.jsdelivr.net/gh/cablepull/koveraage@<full-commit-hash>/dist/koveraage.js"></script>
<script>Koveraage.start(document.getElementById('app'), { datasets: [{ title: 'Mine', data: DATASET }] });</script>
```

Take the commit hash from [releases.json](releases.json). Pin the full hash, never a branch. For a
page that must work with no network, start from `dist/koveraage.html` and replace the datasets.
