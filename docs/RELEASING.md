# Releasing and CDN use

## A release is a commit

Koveraage versions the way the rest of the family does: **the commit hash is the release.** Tags
are not relied on, and jsDelivr serves any commit of a public repository. Every release is listed
with its full commit hash in [../RELEASES.md](../RELEASES.md) and [releases.json](releases.json).
There is no npm package ([ADR 0010](adr/0010-distribution.md)).

## Using Koveraage from the CDN

```html
<div id="app" style="height:100vh"></div>
<script src="https://cdn.jsdelivr.net/gh/cablepull/koveraage@<full-commit-hash>/dist/koveraage.js"></script>
<script>
  Koveraage.start(document.getElementById('app'), { datasets: [{ title: 'Mine', data: myDataset }] });
</script>
```

| Need | File, under the pinned commit |
|---|---|
| The library: both engines and the shell | `dist/koveraage.js` |
| The 3D form of the rings view | `dist/koveraage-3d.js`, fetched by the library from beside itself the first time a 3D view is shown |
| Everything in one page, for use with no network | `dist/koveraage.html` |
| The WebAssembly engine alone | `dist/koveraage-engine.wasm` (already embedded in the library) |

Things to know:

- **The repository must be public.** jsDelivr's GitHub endpoint does not serve private repositories.
- **Pin the full commit hash**, never a branch. This repository uses SHA-256 object names, so the
  full hash is 64 characters.
- **Content security policy.** A strict policy needs `script-src` for `cdn.jsdelivr.net`, and
  `'wasm-unsafe-eval'` for the WebAssembly engine. Without the latter the page runs on the
  JavaScript engine with the same results and says so in its header.

## Cutting a release

1. `node examples/generate.mjs` if the examples changed. `python3 tools/reference.py …` first if
   the reference versions changed.
2. `npm run wasm` if anything under `wasm/` changed. The binary is committed on purpose so the CDN
   can serve it.
3. Bump the version in `package.json`, `wasm/Cargo.toml`, `build.mjs`, `src/shell.js`,
   `src/engine.js` and `wasm/src/lib.rs`.
4. `node tools/schema.mjs`, `node build.mjs`, then `node test/conformance.mjs --update` and
   `node test/conformance.mjs`. Both engines must agree.
5. Open `dist/koveraage.html` from disk and look at every view.
6. Commit and push. **That commit is the release.** Note its full hash.
7. In a second commit, record it: add the version to the top of `docs/releases.json` with the full
   hash, add it to the table and the notes in `RELEASES.md`, and replace the pinned hash in
   `README.md`. Commit and push. `docs/examples/cdn.html` reads `releases.json` when it opens, so
   it follows by itself.
8. Check `https://cdn.jsdelivr.net/gh/cablepull/koveraage@<commit>/dist/koveraage.js` loads, and
   open `examples/cdn.html` on the site.

The record always trails the release by one commit, because a commit cannot contain its own hash.

## The project site

GitHub Pages serves `docs/` on `main`. `docs/.nojekyll` makes Pages serve files as they are.

| Page | What it is |
|---|---|
| `index.html` | The project page |
| `app/` | The single-file app, with the examples inside |
| `examples/modular.html` | The library as Pages serves it, with the 3D module loaded on demand |
| `examples/cdn.html` | The examples from the CDN: library, module and data from the newest release in `releases.json`. `?v=<version>` shows that release. The project page's examples link here. |
