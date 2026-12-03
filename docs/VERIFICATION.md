# What was checked, and against what

Written on 2026-12-03 for versions 0.1.0 and 0.1.1. Each line says what was compared with what. Anything not
on this page was not checked.

## Technique and data component names

Every technique name, tactic, data component name, and technique-to-component link in
`examples/reference.json` and in the four example datasets was copied by `tools/reference.py` from
the files below. None was typed by hand. The tool stops if an id is missing, revoked or deprecated
in its source. The SHA-256 of each source file is recorded in `examples/reference.json`.

| Reference | Version | File | Obtained from |
|---|---|---|---|
| MITRE ATT&CK Enterprise | 20.1 | `enterprise-attack-20.1.json` | `github.com/mitre-attack/attack-stix-data` |
| MITRE ATT&CK for ICS | 20.1 | `ics-attack-20.1.json` | the same repository |
| MITRE ATLAS | 2026.11 | `dist/v6/ATLAS-2026.11.yaml` | `github.com/mitre-atlas/atlas-data` |

- 20.1 is the newest ATT&CK version in that repository's `index.json`, and 2026.11 the newest
  release in ATLAS's `dist/manifest.yaml`, as read on 2026-12-03.
- `examples/reference.json` holds 53 techniques and 49 ATT&CK data components. The examples use
  51 and 46 of them. `T1047` and `T1053.005` are in Topoyaki's coverage list for Miso Mutual and
  in no step here.

### Findings from the check

- **ATT&CK 20.1 has no live data sources.** The Enterprise file holds 38 `x-mitre-data-source`
  objects and all 38 are deprecated. It holds 106 live data components; the ICS file holds 40.
  Techniques reach data components through detection strategies and analytics. Koveraage therefore
  uses data components (`DC` ids), and the phrase "data source" appears nowhere in its vocabulary.
- **One ICS technique names no data component.** `T0831` Manipulation of Control has no data
  component reachable through a detection strategy in the 20.1 file. The Tamago Water example
  keeps it, and the engine reports the step as "no feed could tell us" with the reason
  `noComponents`.
- **Two ATLAS ids used by Topoyaki's example are not in ATLAS 2026.11.** `AML.T0056` and
  `AML.T0057` are in the older `dist/ATLAS.yaml` (version 5.6.0, marked deprecated in the file
  itself) and absent from 2026.11. Koveraage's Umami Assist example uses `AML.T0069.002` System
  Prompt and `AML.T0085.002` Conversation Context and Memory in their place. Step `f:shadow.4`
  therefore has a different technique here than in Topoyaki. This is **inferred** to be a
  renumbering; the ATLAS changelog was not read to confirm it.
- ATLAS publishes no data components. The six components in the Umami Assist example begin `x:`
  and are the dataset's own, marked `"source": "dataset"`.

## Ids shared with the family

`tools/check-family.py` compared the examples with the sibling repositories at these commits:

| Repository | Commit |
|---|---|
| `cablepull/topoyaki` | `c07b68684e59ebf8e47028f37764ce8459259744d4b6b786facf6e0fc411c08f` |
| `cablepull/whoamami` | `e27981b338261c9577684e2bc3071eca9689b31833ae86968fde1ed20d7412bd` |
| `cablepull/tempora` | `44514ec3461ebc0128549ed53d02d873a801db77` |

- 50 of the 51 example assets are entities in Topoyaki's example of the same company, with the
  same id. The one that is not, `ext:preview-env` in Dashi Labs, is meant to be unknown inside.
- Every boundary id is one of Topoyaki's.
- 14 of the 15 routes carry the id of an edge in Whoamami's example of the same company. The
  other, `r:contrib-logs`, has no counterpart there and carries no `ref`.
- All 8 paths have the id of a Topoyaki flow. 52 steps share a Topoyaki step id; 51 have the same
  technique and asset, and `f:shadow.4` differs as described above.
- **Tempora shares no example ids.** Its repository was searched for the four company names and
  none appears. Pairing with Tempora is by the evidence-gap export and by convention only.
- The deep-link form of Topoyaki's and Whoamami's pages (`#example=…&select=…`) was read from
  their `build.mjs`. After the sites were live, one pivot of each kind was opened in headless
  Chrome: `srv:files` in Topoyaki's Miso Mutual and `g:anon-exports` in Whoamami's Dashi Labs.
  Each page opened with that thing selected. The other pivots were not opened.

## The engines

- `node test/conformance.mjs`: both engines against the recorded answers and against each other.
  On 2026-12-03: 10 fixtures, 199 requests, 398 checks, 0 failures. The malformed fixture yields
  71 problems from each engine, identical in path and wording.
- The built single-file page was opened from disk in headless Chrome (1440 by 900): all five views
  of all four examples, the 2D form of the rings view, and the JavaScript engine forced by deep
  link. No console errors. It was **not** opened in Firefox or Safari.
- Speed, measured once on the build machine, 50 analyses of the Miso Mutual example: JavaScript
  89 ms, WebAssembly 193 ms. At this size the WebAssembly engine is slower, because each call
  serialises the dataset across the boundary. No larger dataset was measured.

## The live site

Checked on 2026-12-03 after GitHub Pages was turned on for `main` `/docs`.

- Every page and document under <https://cablepull.github.io/koveraage/> answered 200, and the
  single-file app served there is byte-identical to `docs/app/index.html`.
- `examples/cdn.html` was opened in headless Chrome for all five views of all four examples, the
  2D rings form, and the JavaScript engine forced by deep link. It loaded `koveraage.js` and
  `koveraage-3d.js` from jsDelivr at the 0.1.1 commit, ran on the WebAssembly engine, and logged
  no errors. `?v=0.1.0` loaded the 0.1.0 commit.
- `examples/modular.html` fetched the 3D module from beside the library on demand.
- Files served by jsDelivr at both release commits were compared by SHA-256 with the repository
  and matched.

## The name

Checked on 2026-12-03 for `koveraage`: no GitHub repository or account of that name through the
public search API; no exact-name result in one quoted web search. Near neighbours found:
"Koverage" (a VS Code coverage extension and a bioinformatics tool) and Kovrr (a cyber risk
quantification vendor). Not checked: trademark registries, domain names.

## Not checked

- Trademark and domain availability for the name.
- The licence texts' fitness for any particular use. This is not legal advice.
- Any dataset larger than the examples.
- Browsers other than the one the build was looked at in. See [RELEASING.md](RELEASING.md).
