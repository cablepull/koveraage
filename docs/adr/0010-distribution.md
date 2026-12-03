# ADR 0010: A release is a commit; jsDelivr; no npm; committed build output

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The family versions by commit, serves from jsDelivr, and must run from GitHub Pages, from a CDN,
and as a single page opened from the file system with no network. The author decided there is to
be no npm package.

## Decision

1. Zero runtime dependencies.
2. **No npm package.** `package.json` exists only to name build and test scripts and is marked
   `private`, so it cannot be published.
3. A release is a commit. Tags are not relied on. Each version is recorded with its full commit
   hash in `RELEASES.md` and `docs/releases.json`.
4. CDN use is jsDelivr pinned to the full commit hash, never a branch.
5. Build output is committed: `dist/koveraage.js`, `dist/koveraage-3d.js`,
   `dist/koveraage-engine.wasm`, `dist/koveraage.html`. The WebAssembly module is also embedded
   in `koveraage.js` as base64, so one script tag is enough.
6. `dist/koveraage.html` is the whole thing in one file: both engines, the 3D module and the
   examples. It runs from disk with no network.
7. The project site is `docs/` on `main`. Its example pages load the library from the CDN at the
   release commit.
8. Deep links carry dataset, view, selection, 2D or 3D, axis, path and engine in the URL fragment.
9. Every source file has a one-line copyright and licence header; every built file has a banner.

## Alternatives rejected

- **npm.** Rejected by the author.
- **Tags or GitHub releases as the unit.** Rejected: a tag can move; a full hash cannot.
- **Fetch the .wasm at run time.** Rejected: it fails from `file://`.

## Consequences

- The record of a release trails the release by one commit, because a commit cannot contain its
  own hash.
- Embedding the module makes `koveraage.js` larger than the JavaScript alone.
