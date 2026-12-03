# ADR 0009: Own renderer; absence is drawn; one meaning for 3D

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The thing to draw is absence. A blind spot must be as legible as a finding. The author wants 3D
used where it is useful, one clear meaning per 3D view, and a 2D form of every 3D view.

## Decision

1. The renderer is the project's own, on Canvas 2D, with its own projection for 3D. No drawing or
   graph library.
2. One rule draws a link everywhere: holds is solid; absent is a hollow frame with a cross; no
   feed could tell us is hatched with a dashed outline; disputed is half filled; not reached is a
   faint dotted outline. Nothing absent is left blank.
3. An asset nobody inside knows is drawn as a dashed footprint with a question mark, not omitted.
4. Each asset carries two marks: whether an outside feed reaches it and whether an inside source
   has a record of it.
5. The **rings** view has a 3D form with one meaning: rings on the ground are exposure, the
   outermost the most exposed; height is how far the chain holds. A link that holds is a solid
   block; an absent link is a wire frame in its place.
6. Its 2D form shows the same six links as wedges around each asset.
7. An attack path can be laid over the rings: solid where a deployed detection reads the step it
   leads into, dashed where none does.
8. The 3D form is a module loaded the first time a 3D view is shown. If it does not load, the 2D
   form is used and the page says so.
9. Tables (chains, detections, sources) are HTML, so they can be read, selected and searched.
10. Views can be added with `Koveraage.registerView`.

## Alternatives rejected

- **WebGL.** Rejected for this version: the scenes are tens of objects, and Canvas 2D gives
  dashed and hatched strokes, which carry the meaning, for free.
- **Height as severity.** Rejected: tall would then mean bad in one view and good in the chain.
  Height is presence, so a short column next to a tall one reads as something missing.
- **Colour alone for state.** Rejected: outline, cross and hatch survive greyscale and common
  colour-vision differences.

## Consequences

- Painter's ordering can mis-sort blocks that overlap on screen at extreme angles. Pitch is
  limited to keep this rare.
- Large estates will crowd the rings. Grouping is in docs/NEXT.md.
