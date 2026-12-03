# Koveraage

**Would we see it?**

Koveraage reconciles what an attacker can reach, seen from the outside in, with what a defender
can observe, seen from the inside out, and shows where the two disagree. An exposed thing that
sends no telemetry is the clearest gap. It answers per asset and per route, not with a matrix
coloured by rule count: a rule existing somewhere does not mean this asset sends the log that rule
reads.

It is a front end. It does not scan and it does not collect logs. It reads one JSON dataset built
from what those tools export.

- Project site and live examples: <https://cablepull.github.io/koveraage/>
- Part of a family with [Tempora](https://github.com/cablepull/tempora) (forensic timelines),
  [Topoyaki](https://github.com/cablepull/topoyaki) (system mapping) and
  [Whoamami](https://github.com/cablepull/whoamami) (access and identity).

## The idea

The unit is a **step** an attacker could take: a technique against an asset, or one edge of a
route. For each step the answer is a chain, and the first broken link is the gap:

**exposed → emitted → collected → retained → detected → validated**

Every link is in one of five states, and each is drawn differently, because the thing to draw is
absence:

| State | Meaning |
|---|---|
| holds | A source says so. |
| absent | A source shows the absence: a claim, or silence from a feed that would know. |
| no feed could tell us | A gap in the dataset. Never shown as a finding. |
| sources disagree | Who said what, and when, is kept. |
| not reached | An earlier link broke. |

Gaps, most serious first:

1. Seen from outside and unknown inside: no inventory record, no owner, no telemetry.
2. Seen from outside and sending no telemetry.
3. Telemetry arrives and no detection reads it.
4. A detection exists and has never been shown to fire.
5. Known inside and exposed, and the outside view missed it.

Exposure is not only the internet. It is a set of rings on several axes: reachable from a vendor
connection, from a compromised workstation, or along an access route all count. A gap is ranked by
where its chain breaks and how exposed the asset is.

## Use it

There is no npm package. Load the library from jsDelivr, pinned to a release commit:

```html
<div id="app" style="height:100vh"></div>
<script src="https://cdn.jsdelivr.net/gh/cablepull/koveraage@d0dd1c0129ecb1fb57faa495301d20893c8c4dbe2e07604511839758501391d3/dist/koveraage.js"></script>
<script>
  Koveraage.start(document.getElementById('app'), { datasets: [{ title: 'Mine', data: myDataset }] });
</script>
```

Or open [`dist/koveraage.html`](dist/koveraage.html) from disk: one file, both engines, the
examples inside, no network.

Without a page:

```js
const K = require('./src/engine.js');
K.validate(dataset);   // every problem, each with a path
K.analyze(dataset);    // rings, assets, steps, detections, paths, gaps, datasetGaps, disagreements
```

## What is in it

- **Input contract `koveraage: "1"`**, with a [JSON schema](schema/dataset.schema.json) and a
  validator that reports every problem at once with a path to each.
- **Two engines, one interface**: a JavaScript reference engine and a Rust engine compiled to
  WebAssembly, held to the same answers by one conformance suite. The page falls back to
  JavaScript by itself and always shows the engine in use.
- **Its own renderer.** Five views: rings (3D, with a 2D form), chains, paths, detections, sources.
- **Provenance**: who said what and when, where sources disagree, exportable.
- **Four simulated environments**: Dashi Labs, Miso Mutual, Umami Assist and Tamago Water, sharing
  ids with the family's other examples. Their numbers are in [docs/EXAMPLES.md](docs/EXAMPLES.md).
- Zero runtime dependencies.

## Documentation

| | |
|---|---|
| [docs/INPUT-CONTRACT.md](docs/INPUT-CONTRACT.md) | Every field of the dataset |
| [docs/ONTOLOGY.md](docs/ONTOLOGY.md), [docs/ontology.json](docs/ontology.json) | Every concept and vocabulary; the JSON is generated from the code |
| [docs/LLM-GUIDE.md](docs/LLM-GUIDE.md), [llms.txt](llms.txt) | For language models |
| [skills/koveraage](skills/koveraage/SKILL.md) | A skill that teaches a model to use the library |
| [skills/koveraage-family](skills/koveraage-family/SKILL.md) | A skill for using it with Topoyaki, Whoamami and Tempora |
| [docs/adr](docs/adr/README.md) | Architecture decision records |
| [docs/INTERACTIONS.md](docs/INTERACTIONS.md) | UML, in Mermaid |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | What was checked, and against what |
| [RELEASES.md](RELEASES.md), [docs/RELEASING.md](docs/RELEASING.md) | Features by version; how a release is cut and pinned |
| [docs/NEXT.md](docs/NEXT.md) | Notes for the next version. Nothing in it is decided. |

## Build and test

```
node examples/generate.mjs        # the four example datasets
npm run wasm                      # the Rust engine (needs the wasm32-unknown-unknown target)
node tools/schema.mjs             # the JSON schema
node build.mjs                    # dist/ and docs/
node test/conformance.mjs         # both engines, against each other and the record
```

## The examples are contrived

Every example environment is contrived. Any similarity to real companies is coincidental.
Similarities to how real environments and intrusions behave are intended.

## Licence

[PolyForm Noncommercial License 1.0.0](LICENSE). Copyright (c) 2026 Mehmet Yilmaz, who reserves
the right to license it commercially. Technique and data component names in the examples belong
to their publishers; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
