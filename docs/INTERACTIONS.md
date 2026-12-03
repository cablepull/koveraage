# Interactions

UML for Koveraage, in Mermaid, tracked with the code. Each diagram was parsed and rendered with
Mermaid 11.17.2 in a headless browser on 2026-12-03.

## 1. What loads what

```mermaid
sequenceDiagram
    participant Page
    participant Shell as Shell (src/shell.js)
    participant Wasm as WebAssembly engine
    participant JS as JavaScript engine
    participant Mod as 3D module
    Page->>Shell: Koveraage.start(element, { datasets })
    Shell->>Wasm: instantiate embedded module
    alt module loads
        Wasm-->>Shell: { op: none } answers with a version
        Shell->>Wasm: analyze(dataset)
        Wasm-->>Shell: analysis
    else module does not load
        Wasm--xShell: error
        Shell->>JS: analyze(dataset)
        JS-->>Shell: analysis
    end
    Shell->>Page: draw view, name the engine in the header
    opt a 3D view is shown for the first time
        Shell->>Mod: fetch koveraage-3d.js from beside the library
        alt it loads
            Mod-->>Shell: register3D(draw)
        else it does not
            Shell->>Page: draw the 2D form and say so
        end
    end
```

## 2. The dataset

```mermaid
classDiagram
    class Dataset { koveraage : "1"  meta }
    class Feed { id  class  vantage  speaksFor }
    class Claim { subject  attribute  value  feed  observedAt  evidence }
    class Adjudication { subject  attribute  value  author  decidedAt }
    class Asset { id  name  type  boundary  ref }
    class Boundary { id  parent }
    class Ring { id  axis  rank }
    class Route { id  from  to  ring  ref }
    class Component { id  name  source }
    class Technique { id  name  components }
    class Step { id  technique  asset  route  needs }
    class Path { id  steps }
    class Detection { id  techniques  reads  scope }
    Dataset "1" o-- "*" Feed
    Dataset "1" o-- "*" Claim
    Dataset "1" o-- "*" Asset
    Dataset "1" o-- "*" Step
    Dataset "1" o-- "*" Detection
    Feed "1" <-- "*" Claim : said by
    Claim "*" --> "1" Asset : about
    Claim "*" --> "1" Route : about
    Claim "*" --> "1" Detection : about
    Adjudication "*" --> "1" Asset : decides
    Asset "*" --> "0..1" Boundary
    Route "*" --> "1" Asset : to
    Route "*" --> "1" Ring
    Step "*" --> "1" Technique
    Step "*" --> "1" Asset
    Step "*" --> "0..1" Route
    Technique "*" --> "*" Component : could be shown by
    Detection "*" --> "*" Component : reads
    Detection "*" --> "*" Technique : is for
    Path "1" o-- "*" Step
```

## 3. One step through the chain

```mermaid
flowchart TD
    S([Step: technique against asset]) --> E{exposed?}
    E -- no ring, a feed speaks for exposure --> NE[notExposed]
    E -- no ring, no feed speaks --> DG[datasetGap]
    E -- yes --> M{emitted?}
    M -- proven absent --> SI[silent]
    M -- yes --> C{collected?}
    C -- proven absent --> UC[uncollected]
    C -- yes --> R{retained?}
    R -- too short or none --> UR[unretained]
    R -- yes --> D{detected?}
    D -- no deployed detection reads it --> UD[unread]
    D -- yes --> V{validated?}
    V -- no passing recent test --> UP[unproven]
    V -- yes --> OK[covered]
    M -- unknown --> DG
    C -- unknown --> DG
    R -- unknown --> DG
    D -- unknown --> DG
    V -- unknown --> DG
    M -- feeds disagree --> DI[disputed]
    C -- feeds disagree --> DI
    R -- feeds disagree --> DI
    D -- feeds disagree --> DI
```

## 4. How one yes or no question gets its state

```mermaid
stateDiagram-v2
    [*] --> Gather : newest claim per feed
    Gather --> Disagree : some say yes and some say no
    Disagree --> Decided : an adjudication exists
    Disagree --> disputed : none exists
    Decided --> yes : it says true
    Decided --> no : it says false
    Gather --> yes : a feed says yes
    Gather --> no : a feed says no
    Gather --> Silence : no claim at all
    Silence --> no : a feed speaks for this and lists nothing
    Silence --> unknown : no feed speaks for this
    yes --> [*]
    no --> [*]
    unknown --> [*]
    disputed --> [*]
```

## 5. The two reconciliation findings

```mermaid
flowchart LR
    O[Outside feed puts the asset on a ring] --> Q1{Inside record?}
    Q1 -- proven none, no owner, no telemetry --> U[unknownInside]
    Q1 -- yes --> Fine[chains are judged per step]
    I[Inside source or route puts the asset on a ring] --> Q2{Does an outside feed speak for that ring here?}
    Q2 -- yes, and it lists nothing --> X[missedOutside]
    Q2 -- no --> Nothing[nothing to conclude]
```

## 6. Selecting something

```mermaid
sequenceDiagram
    actor Reader
    participant Shell
    participant Engine
    Reader->>Shell: click an asset, a step, a gap or a row
    Shell->>Shell: resolve the id (a gap resolves to its step or asset)
    Shell->>Engine: provenance(dataset, subject)
    Engine-->>Shell: every claim and decision about it
    Shell->>Reader: side panel: chain link by link, who said what and when, pivots
    Shell->>Reader: URL fragment updated: example, view, select, mode, axis, path
```

## 7. Release and CDN

```mermaid
sequenceDiagram
    participant Dev as Author
    participant Repo as cablepull/koveraage
    participant CDN as jsDelivr
    participant Site as GitHub Pages
    Dev->>Repo: commit A: source and built files (the release)
    Dev->>Repo: commit B: record A's full hash in releases.json and RELEASES.md
    Site->>Repo: serves docs/ on main
    Site->>CDN: examples/cdn.html requests koveraage.js at commit A
    CDN->>Repo: fetches the file at that commit
    CDN-->>Site: library, 3D module, example data
```
