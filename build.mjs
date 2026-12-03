// Builds dist/ and the published pages. No dependencies. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
//   node build.mjs          (run `cargo build --release --target wasm32-unknown-unknown` in wasm/ first to refresh the module)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const VERSION = '0.1.1';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const out = (p, t) => { mkdirSync(new URL(p.replace(/[^/]+$/, ''), import.meta.url), { recursive: true }); writeFileSync(new URL(p, import.meta.url), t); console.log(p, (Buffer.byteLength(t) / 1024).toFixed(0) + ' kB'); };
const NOTE = 'Copyright (c) 2026 Mehmet Yilmaz | PolyForm Noncommercial License 1.0.0 | https://github.com/cablepull/koveraage';

const built = new URL('wasm/target/wasm32-unknown-unknown/release/koveraage_engine.wasm', import.meta.url);
mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
if (existsSync(built)) copyFileSync(built, new URL('dist/koveraage-engine.wasm', import.meta.url));
const wasmFile = new URL('dist/koveraage-engine.wasm', import.meta.url);
const wasm = existsSync(wasmFile) ? readFileSync(wasmFile) : null;
if (!wasm) console.log('note: no WebAssembly engine built; the bundle will run on the JavaScript engine');
const png = (f) => existsSync(new URL(f, import.meta.url)) ? 'data:image/png;base64,' + readFileSync(new URL(f, import.meta.url)).toString('base64') : '';
const logo = png('docs/img/icon-64.png'), favicon = png('docs/img/icon-32.png');
const banner = `/*! koveraage ${VERSION} | ${NOTE} */\n`;
const start = `
/* One call: Koveraage.start(element, { datasets: [{ title, data }] }). Uses the embedded WebAssembly engine, or JavaScript if it will not load.
   The 3D form of the rings view is a module, koveraage-3d.js beside this file, fetched the first time a 3D view is shown. */
(function (root) {
  var B64 = '${wasm ? wasm.toString('base64') : ''}';
  var K = root.Koveraage;
  K.logo = '${logo}';
  var cs = typeof document !== 'undefined' ? document.currentScript : null;
  K.moduleBase = cs && cs.src ? cs.src.replace(/[^/]*$/, '') : '';
  K.set3DLoader(function (done) {
    if (!K.moduleBase) { done(false); return; }
    var s = document.createElement('script'); s.src = K.moduleBase + 'koveraage-3d.js'; s.onload = function () { done(true); }; s.onerror = function () { done(false); }; document.head.appendChild(s);
  });
  K.wasmBytes = function () { if (!B64) return null; var s = atob(B64), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  K.start = function (element, options) {
    options = options || {};
    if (!options.wasmBytes && options.engine !== 'javascript') { try { options.wasmBytes = K.wasmBytes(); } catch (e) { /* JavaScript engine */ } }
    return K.mount(element, options).ready;
  };
  K.engineJS = root.KoveraageEngineJS; K.text = root.KoveraageText;
})(typeof self !== 'undefined' ? self : this);
`;
const bundle = banner + ['src/engine.js', 'src/wasm-engine.js', 'src/text.js', 'src/shell.js'].map(read).join('\n') + start;
const three = `/*! koveraage ${VERSION}: 3D module | ${NOTE} */\n` + read('src/three.js');
out('dist/koveraage.js', bundle);
out('dist/koveraage-3d.js', three);

const order = ['dashi-labs', 'miso-mutual', 'umami-assist', 'tamago-water'];
const examples = readdirSync(new URL('examples/data/', import.meta.url)).sort().map((f) => JSON.parse(read('examples/data/' + f))).sort((a, b) => order.indexOf(a.meta.id) - order.indexOf(b.meta.id));
const safe = (t) => t.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const page = (script, data) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>koveraage</title>
<meta name="description" content="Koveraage: would we see it? Exposure reconciled with telemetry and detection, per asset and per route.">
<!-- koveraage ${VERSION} | ${NOTE} -->
${favicon ? `<link rel="icon" type="image/png" href="${favicon}">` : ''}
<style>html,body{margin:0;height:100%;background:#12100e}#app{height:100vh;height:100dvh}</style>
</head>
<body>
<div id="app"></div>
<noscript>Koveraage needs JavaScript.</noscript>
${script}
<script>
(function () {
  var params = {}; (location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) params[p[0]] = decodeURIComponent(p[1] || ''); });
  function go(datasets) {
    Koveraage.start(document.getElementById('app'), { datasets: datasets, dataset: params.example, view: params.view, mode: params.mode, axis: params.axis, path: params.path, engine: params.engine, select: params.select,
      onState: function (s) { try { history.replaceState(null, '', '#example=' + encodeURIComponent(s.dataset || '') + '&view=' + s.view + (s.select ? '&select=' + encodeURIComponent(s.select) : '') + (s.mode === '2d' ? '&mode=2d' : '')
        + (s.axis && s.axis !== 'all' ? '&axis=' + encodeURIComponent(s.axis) : '') + (s.path ? '&path=' + encodeURIComponent(s.path) : '') + (params.engine ? '&engine=' + params.engine : '')); } catch (e) { /* file pages may refuse */ } } })
      .then(function (app) { window.koveraageApp = app; });
  }
  ${data}
})();
</script>
</body>
</html>
`;
const inline = 'go(' + safe(JSON.stringify(examples.map((d) => ({ title: d.meta.title, data: d })))) + ');';
const fetched = (prefix) => `Promise.all(${JSON.stringify(examples.map((d) => prefix + d.meta.id + '.json'))}.map(function (u) { return fetch(u).then(function (r) { return r.json(); }); })).then(function (list) { go(list.map(function (d) { return { title: d.meta.title, data: d }; })); });`;
// 1. the single file: both engines, the 3D module and the examples inside; runs from disk with no network
const single = page('<script>\n' + safe(bundle) + '\n' + safe(three) + '</script>', inline);
out('dist/koveraage.html', single);
out('docs/app/index.html', single);
// 2. the library as GitHub Pages serves it: the 3D module loads on demand from beside it
out('docs/koveraage.js', bundle); out('docs/koveraage-3d.js', three);
for (const d of examples) out('docs/examples/data/' + d.meta.id + '.json', JSON.stringify(d) + '\n');
out('docs/examples/modular.html', page('<script src="../koveraage.js"></script>', fetched('data/')));
// 3. the examples from the CDN: the library, its module and the example data all come from the commit that is the release.
//    examples/cdn.html shows the newest release in docs/releases.json; examples/cdn.html?v=0.1.0 shows that one.
out('docs/examples/cdn.html', page('', `var want = (location.search.match(/[?&]v=([^&]+)/) || [])[1];
  fetch('../releases.json').then(function (r) { return r.json(); }).then(function (list) {
    var rel = list.filter(function (x) { return x.version === want; })[0] || list[0];
    if (!rel) { document.getElementById('app').textContent = 'No release is on record yet.'; return; }
    var base = 'https://cdn.jsdelivr.net/gh/cablepull/koveraage@' + rel.commit + '/';
    var s = document.createElement('script'); s.src = base + rel.library;
    s.onload = function () {
      Promise.all(rel.examples.map(function (id) { return fetch(base + 'docs/examples/data/' + id + '.json').then(function (r) { return r.json(); }); }))
        .then(function (data) { go(data.map(function (d) { return { title: d.meta.title, data: d }; })); document.title = 'koveraage ' + rel.version + ' from the CDN'; });
    };
    s.onerror = function () { document.getElementById('app').textContent = 'The CDN did not serve release ' + rel.version + ' (' + rel.commit.slice(0, 7) + ').'; };
    document.head.appendChild(s);
  });`));
out('docs/llms.txt', read('llms.txt'));
out('docs/dataset.schema.json', read('schema/dataset.schema.json'));
// 4. the vocabulary, generated from the code, for people and models
const E = require('./src/engine.js'), T = require('./src/text.js');
out('docs/ontology.json', JSON.stringify({ koveraage: VERSION, engine: E.version, contract: E.contract, vocabulary: E.vocabulary,
  words: { links: T.LINK, states: T.STATE, kinds: T.KIND, reasons: T.REASON, proofs: T.PROOF, rungs: T.RUNG }, reference: JSON.parse(read('examples/reference.json')).sources }, null, 1) + '\n');
// 5. the examples in numbers, so no document has to quote a count by hand
const kinds = E.vocabulary.kinds.map((k) => k.kind);
const rows = examples.map((d) => ({ d, a: E.analyze(d) }));
out('docs/EXAMPLES.md', `# The examples, in numbers\n\nGenerated by \`build.mjs\` from the four example datasets with the JavaScript engine ${E.version}. Do not edit.\n\n`
  + '> ' + examples[0].meta.disclaimer + '\n\n'
  + '| Example | Assets | Steps | Detections | Feeds | Claims | Paths | Gaps | No feed could tell us | Disagreements |\n|---|---|---|---|---|---|---|---|---|---|\n'
  + rows.map(({ d, a }) => `| [${d.meta.title}](app/#example=${d.meta.id}) | ${a.summary.assets} | ${a.summary.steps} | ${a.summary.detections} | ${a.summary.feeds} | ${a.summary.claims} | ${a.paths.length} | ${a.summary.gaps} | ${a.summary.datasetGaps} | ${a.summary.disagreements} |`).join('\n')
  + '\n\n## By kind\n\nSteps by kind, plus the two per-asset kinds (`unknownInside`, `missedOutside`), which are counted per asset.\n\n| Example | ' + kinds.join(' | ') + ' |\n|---|' + kinds.map(() => '---|').join('') + '\n'
  + rows.map(({ d, a }) => `| ${d.meta.id} | ` + kinds.map((k) => a.summary.kinds[k]).join(' | ') + ' |').join('\n')
  + '\n\n## Paths\n\n| Example | Path | Steps | With no deployed detection reading them | First step a deployed detection reads |\n|---|---|---|---|---|\n'
  + rows.map(({ d, a }) => a.paths.map((p) => `| ${d.meta.id} | ${p.name} | ${p.steps.length} | ${p.dark} | ${p.firstSeen < 0 ? 'none' : p.firstSeen + 1} |`).join('\n')).join('\n')
  + '\n\n## What each example is for\n\n' + examples.map((d) => `- **${d.meta.title}.** ${d.meta.description}`).join('\n') + '\n');
