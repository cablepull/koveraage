/*! koveraage shell: the renderer and the interface. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* Draws one analysis. Computes nothing about coverage itself: every answer on screen comes from the engine. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./wasm-engine.js'), require('./text.js'));
  else root.Koveraage = factory(root.KoveraageEngineJS, root.KoveraageEngineWasm, root.KoveraageText);
})(typeof self !== 'undefined' ? self : this, function (EngineJS, WasmLoader, Text) {
  'use strict';
  var VERSION = '0.1.1';
  var C = { bg: '#12100e', panel: '#1b1815', line: '#37322b', ink: '#efe9df', dim: '#a39a8d', yes: '#57c7a0', no: '#ff6b5e', unknown: '#e2b04a', disputed: '#b48cff', blocked: '#5a534a', accent: '#a98bff', outside: '#6fb6ff', inside: '#f0a35e' };
  var LINKS = EngineJS.vocabulary.links;
  var CSS = '.kv{position:relative;display:flex;flex-direction:column;height:100%;background:' + C.bg + ';color:' + C.ink + ';font:13px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;overflow:hidden}'
    + '.kv *{box-sizing:border-box}.kv-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid ' + C.line + ';background:' + C.panel + '}'
    + '.kv-mark{font-weight:700;font-size:17px;letter-spacing:.2px;display:flex;align-items:center;gap:8px}.kv-mark img{width:26px;height:26px;border-radius:6px}.kv-mark b{color:' + C.inside + ';font-weight:700}'
    + '.kv select{max-width:230px}.kv select,.kv-btn{background:' + C.bg + ';color:' + C.ink + ';border:1px solid ' + C.line + ';border-radius:6px;padding:4px 8px;font:inherit;cursor:pointer}.kv-btn:hover,.kv-btn.on{border-color:' + C.accent + '}.kv-btn.on{background:#2a2340}'
    + '.kv-tabs{display:flex;gap:4px;flex-wrap:wrap}.kv-engine{margin-left:auto;color:' + C.dim + ';font-size:12px;cursor:pointer;border:1px dashed ' + C.line + ';border-radius:6px;padding:3px 8px}'
    + '.kv-body{flex:1;display:flex;min-height:0}.kv-stage{flex:1;min-width:0;position:relative;overflow:auto}.kv-stage canvas{display:block}.kv-doc{padding:14px 16px;max-width:1100px}'
    + '.kv-side{width:360px;max-width:42%;border-left:1px solid ' + C.line + ';background:' + C.panel + ';overflow:auto;padding:12px 14px}'
    + '.kv-foot{display:flex;flex-wrap:wrap;gap:14px;align-items:center;padding:6px 12px;border-top:1px solid ' + C.line + ';color:' + C.dim + ';font-size:12px;background:' + C.panel + '}'
    + '.kv h3{margin:0 0 6px;font-size:15px}.kv h4{margin:14px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:' + C.dim + '}.kv p{margin:4px 0}.kv small,.kv .dim{color:' + C.dim + '}'
    + '.kv table{border-collapse:collapse;width:100%}.kv td,.kv th{text-align:left;padding:4px 8px;border-bottom:1px solid ' + C.line + ';vertical-align:top}.kv th{color:' + C.dim + ';font-weight:500;font-size:12px;position:sticky;top:0;background:' + C.bg + '}'
    + '.kv tr.pick{cursor:pointer}.kv tr.pick:hover td{background:#211d19}.kv tr.sel td{background:#2a2340}'
    + '.kv-c{display:inline-block;width:18px;height:18px;border-radius:3px;vertical-align:middle;margin-right:2px}'
    + '.kv-c.yes{background:' + C.yes + '}.kv-c.no{border:2px solid ' + C.no + ';background:linear-gradient(45deg,transparent 44%,' + C.no + ' 44%,' + C.no + ' 56%,transparent 56%),linear-gradient(-45deg,transparent 44%,' + C.no + ' 44%,' + C.no + ' 56%,transparent 56%)}'
    + '.kv-c.unknown{border:2px dashed ' + C.unknown + ';background:repeating-linear-gradient(45deg,transparent 0 3px,' + C.unknown + '88 3px 5px)}.kv-c.disputed{background:linear-gradient(90deg,' + C.disputed + ' 50%,transparent 50%);border:2px solid ' + C.disputed + '}'
    + '.kv-c.blocked{border:1px dotted ' + C.blocked + '}.kv-gap{padding:8px 10px;border:1px solid ' + C.line + ';border-radius:8px;margin:6px 0;cursor:pointer;border-left-width:4px}.kv-gap:hover{border-color:' + C.accent + '}'
    + '.kv-tag{display:inline-block;border-radius:10px;padding:0 8px;font-size:11px;border:1px solid ' + C.line + ';color:' + C.dim + ';margin-right:4px}.kv-score{float:right;font-variant-numeric:tabular-nums;color:' + C.dim + '}'
    + '.kv-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kv-box{border:1px solid ' + C.line + ';border-radius:8px;padding:8px}.kv-box.out{border-top:3px solid ' + C.outside + '}.kv-box.in{border-top:3px solid ' + C.inside + '}'
    + '.kv a{color:' + C.accent + '}.kv-note{color:' + C.unknown + '}.kv code{font:12px ui-monospace,Menlo,Consolas,monospace;color:#d8cfc2}';
  function kindColor(kind) { return kind === 'covered' ? C.yes : kind === 'datasetGap' ? C.unknown : kind === 'disputed' ? C.disputed : kind === 'notExposed' || kind === '' ? C.blocked : C.no; }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'on') { for (var ev in attrs.on) e.addEventListener(ev, attrs.on[ev]); } else if (attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k]); }
    [].concat(kids || []).forEach(function (c) { if (c !== null && c !== undefined) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function download(name, text, type) { var a = h('a', { href: URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })), download: name }); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function chip(state, title) { return h('span', { class: 'kv-c ' + state, title: title || Text.STATE[state] }); }
  function chain(links) { return h('span', { style: 'white-space:nowrap' }, links.map(function (l) { return chip(l.state, Text.LINK[l.link][0] + ': ' + Text.linkSentence(l)); })); }
  function short(t, n) { return t.length > n ? t.slice(0, n - 1) + '…' : t; }

  /* One rule for drawing a link, used by every canvas view: presence is solid, absence is drawn, never left blank. */
  function drawCell(g, x, y, w, hh, state) {
    g.save(); g.setLineDash([]); g.lineWidth = 1.5;
    if (state === 'yes') { g.fillStyle = C.yes; g.fillRect(x, y, w, hh); }
    else if (state === 'no') { g.strokeStyle = C.no; g.strokeRect(x + 1, y + 1, w - 2, hh - 2); g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + w - 2, y + hh - 2); g.moveTo(x + w - 2, y + 2); g.lineTo(x + 2, y + hh - 2); g.stroke(); }
    else if (state === 'unknown') { g.strokeStyle = C.unknown; g.setLineDash([3, 2]); g.strokeRect(x + 1, y + 1, w - 2, hh - 2); g.setLineDash([]); g.globalAlpha = 0.6; g.beginPath(); for (var i = -hh; i < w; i += 5) { g.moveTo(x + Math.max(i, 0), y + Math.max(-i, 0)); g.lineTo(x + Math.min(i + hh, w), y + Math.min(w - i, hh)); } g.stroke(); }
    else if (state === 'disputed') { g.fillStyle = C.disputed; g.fillRect(x, y, w / 2, hh); g.strokeStyle = C.disputed; g.strokeRect(x + 1, y + 1, w - 2, hh - 2); }
    else { g.strokeStyle = C.blocked; g.setLineDash([1, 3]); g.strokeRect(x + 1, y + 1, w - 2, hh - 2); }
    g.restore();
  }
  var views = [], draw3d = null, load3d = null;

  function mount(element, opts) {
    opts = opts || {};
    if (!document.getElementById('kv-css')) document.head.appendChild(h('style', { id: 'kv-css', text: CSS }));
    var S = { datasets: opts.datasets || [], data: null, A: null, view: opts.view || 'rings', sel: opts.select || '', three: opts.mode !== '2d', axis: opts.axis || 'all', path: opts.path || '', engine: EngineJS, engines: { javascript: EngineJS }, note: '',
      rolled: false, yaw: 0.6, pitch: 0.62, zoom: 1, hits: [], note3d: '' };
    var stage = h('div', { class: 'kv-stage' }), side = h('div', { class: 'kv-side' }), head = h('div', { class: 'kv-head' }), foot = h('div', { class: 'kv-foot' });
    var rootEl = h('div', { class: 'kv' }, [head, h('div', { class: 'kv-body' }, [stage, side]), foot]);
    element.innerHTML = ''; element.appendChild(rootEl);
    function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
    function emit() { if (opts.onState) opts.onState({ dataset: S.data && S.data.meta ? S.data.meta.id : '', view: S.view, select: S.sel, mode: S.three ? '3d' : '2d', axis: S.axis, path: S.path, engine: S.engine.name }); }
    function select(id) { S.sel = id || ''; render(); }
    function setView(v) { S.view = v; render(); }
    function analyzeNow() { S.A = S.data ? S.engine.analyze(S.data) : null; }
    function setDataset(i) {
      var d = typeof i === 'string' ? S.datasets.filter(function (x) { return x.data && x.data.meta && x.data.meta.id === i; })[0] : S.datasets[i];
      S.data = d ? d.data : (S.datasets[0] ? S.datasets[0].data : null); analyzeNow();
      if (S.A && S.A.ok && S.sel && !resolve(S.sel)) S.sel = '';
      if (S.A && S.A.ok && S.path && !byId(S.A.paths, S.path)) S.path = '';
      render();
    }
    function setEngine(name) { if (S.engines[name]) { S.engine = S.engines[name]; analyzeNow(); render(); } }
    /* what a selection id points at */
    function resolve(id) {
      var A = S.A, g = byId(A.gaps, id) || byId(A.datasetGaps, id);
      if (g) id = g.step || g.asset;
      var x;
      if ((x = byId(A.steps, id))) return { kind: 'step', step: x, asset: byId(A.assets, x.asset) };
      if ((x = byId(A.assets, id))) return { kind: 'asset', asset: x };
      if ((x = byId(A.detections, id))) return { kind: 'detection', detection: x };
      if ((x = byId(A.routes, id))) return { kind: 'route', route: x };
      return null;
    }
    /* the step that stands for an asset on the rings: the one whose chain breaks earliest, then the highest score */
    function worst(a) { var best = null; a.steps.forEach(function (id) { var s = byId(S.A.steps, id); if (!best || s.depth < best.depth || (s.depth === best.depth && s.score > best.score)) best = s; }); return best; }
    function statesOf(a) {
      var w = worst(a);
      if (w) return w.links.map(function (l) { return l.state; });
      return [a.exposure.length ? 'yes' : 'unknown', 'blocked', 'blocked', 'blocked', 'blocked', 'blocked'];
    }
    function axes() { var out = []; S.A.rings.forEach(function (r) { if (out.indexOf(r.axis) < 0) out.push(r.axis); }); return out; }

    /* ---- header and footer ---- */
    function renderHead() {
      head.innerHTML = '';
      head.appendChild(h('div', { class: 'kv-mark' }, [Koveraage.logo ? h('img', { src: Koveraage.logo, alt: '' }) : null, h('span', {}, ['Kover', h('b', { text: 'aa' }), 'ge'])]));
      if (S.datasets.length > 1) head.appendChild(h('select', { 'aria-label': 'Dataset', on: { change: function (e) { S.sel = ''; S.path = ''; setDataset(+e.target.value); } } }, S.datasets.map(function (d, i) { return h('option', { value: i, selected: d.data === S.data ? 'selected' : undefined, text: d.title || (d.data.meta && d.data.meta.id) || 'Dataset ' + (i + 1) }); })));
      head.appendChild(h('div', { class: 'kv-tabs' }, views.map(function (v) { return h('button', { class: 'kv-btn' + (S.view === v.id ? ' on' : ''), text: v.label, title: v.title, on: { click: function () { setView(v.id); } } }); })));
      var v = byId(views, S.view);
      if (S.A && S.A.ok && v && v.rings) {
        head.appendChild(h('select', { 'aria-label': 'Exposure axis', title: 'Rings are grouped into axes. Pick one, or the most exposed ring across all of them.', on: { change: function (e) { S.axis = e.target.value; render(); } } },
          [h('option', { value: 'all', text: 'Axis: most exposed', selected: S.axis === 'all' ? 'selected' : undefined })].concat(axes().map(function (a) { return h('option', { value: a, text: 'Axis: ' + a, selected: S.axis === a ? 'selected' : undefined }); }))));
        head.appendChild(h('select', { 'aria-label': 'Path', on: { change: function (e) { S.path = e.target.value; render(); } } },
          [h('option', { value: '', text: 'No path drawn' })].concat(S.A.paths.map(function (p) { return h('option', { value: p.id, text: 'Path: ' + p.name, selected: S.path === p.id ? 'selected' : undefined }); }))));
        head.appendChild(h('button', { class: 'kv-btn' + (S.three ? ' on' : ''), text: S.three ? '3D' : '2D', title: 'In 3D, height is how far the chain holds. The 2D form shows the same six links as wedges.', on: { click: function () { S.three = !S.three; render(); } } }));
      }
      var both = S.engines.webassembly && S.engines.javascript;
      head.appendChild(h('div', { class: 'kv-engine', title: both ? 'Both engines are loaded and give the same answers. Click to switch.' : S.note || 'Only this engine is loaded.',
        text: 'Engine: ' + S.engine.name + ' ' + S.engine.version + (S.note ? ' (' + S.note + ')' : ''), on: { click: function () { if (both) setEngine(S.engine.name === 'WebAssembly' ? 'javascript' : 'webassembly'); } } }));
    }
    function renderFoot() {
      foot.innerHTML = '';
      [['yes', 'holds'], ['no', 'absent, and a source shows it'], ['unknown', 'no feed could tell us'], ['disputed', 'sources disagree'], ['blocked', 'not reached']].forEach(function (k) { foot.appendChild(h('span', {}, [chip(k[0]), ' ' + k[1]])); });
      foot.appendChild(h('span', { text: 'Links, in order: ' + LINKS.join(' → ') }));
      if (S.data && S.data.meta && S.data.meta.disclaimer) foot.appendChild(h('span', { text: S.data.meta.disclaimer }));
      foot.appendChild(h('span', { text: 'koveraage ' + VERSION + ' © 2026 Mehmet Yilmaz, PolyForm Noncommercial 1.0.0' }));
    }

    /* ---- side panel ---- */
    function gapCard(g) {
      var k = Text.KIND[g.kind];
      return h('div', { class: 'kv-gap', style: 'border-left-color:' + kindColor(g.kind), on: { click: function () { select(g.id); } } }, [h('span', { class: 'kv-score', text: g.kind === 'datasetGap' ? '' : String(g.score), title: 'Kind weight times ring weight' }),
        h('div', {}, [h('b', { text: Text.gapTitle(g, S.A) })]), h('div', { class: 'dim', text: (g.ring ? 'Ring: ' + byId(S.A.rings, g.ring).name + '. ' : '') + 'Breaks at ' + g.link + (g.reason ? ': ' + Text.REASON[g.reason] : '') + '.' }),
        h('div', { class: 'dim', text: k[1] })]);
    }
    function pivots(kind, ref) {
      var list = (S.data.meta.pivots || []).filter(function (p) { return p && p.on === kind && ref; });
      return list.length ? h('p', {}, list.map(function (p) { return h('a', { href: String(p.template).replace('{ref}', encodeURIComponent(ref)), target: '_blank', rel: 'noopener', text: p.label + ' ', style: 'margin-right:10px' }); })) : null;
    }
    function claimsTable(subject) {
      var p = S.engine.provenance(S.data, subject);
      if (!p.claims.length) return h('p', { class: 'kv-note', text: 'No feed says anything about this. Whatever is drawn for it comes from silence, not from a claim.' });
      return h('table', {}, [h('tr', {}, ['Attribute', 'Value', 'Feed', 'Seen'].map(function (t) { return h('th', { text: t }); }))].concat(p.claims.map(function (c) {
        return h('tr', {}, [h('td', {}, [h('code', { text: c.attribute })]), h('td', { text: String(c.value) }), h('td', { text: c.feedName + ' (' + c.vantage + ')' }), h('td', { class: 'dim', text: c.observedAt.slice(0, 10), title: c.evidence ? JSON.stringify(c.evidence) : '' })]);
      })).concat(p.adjudications.map(function (a) { return h('tr', {}, [h('td', {}, [h('code', { text: a.attribute })]), h('td', { text: String(a.value) }), h('td', { text: 'Decided by ' + a.author + (a.note ? ': ' + a.note : '') }), h('td', { class: 'dim', text: a.decidedAt.slice(0, 10) })]); })));
    }
    function assetPanel(a) {
      var out = [h('h3', { text: a.name }), h('p', { class: 'dim', text: [a.type, a.boundary, a.id].filter(Boolean).join(' · ') }), pivots('asset', a.ref)];
      var outside = [], inside = [];
      a.exposure.forEach(function (e) { var r = byId(S.A.rings, e.ring); if (e.outside.length) outside.push(r.name + ' (' + e.outside.join(', ') + ')'); if (e.inside.length || e.routes.length) inside.push(r.name + ' (' + e.inside.concat(e.routes).join(', ') + ')'); });
      out.push(h('div', { class: 'kv-two' }, [h('div', { class: 'kv-box out' }, [h('b', { text: 'Outside in' }), h('p', { text: outside.length ? 'Reaches it on: ' + outside.join('; ') : 'No outside feed lists it.' })]),
        h('div', { class: 'kv-box in' }, [h('b', { text: 'Inside out' }), h('p', {}, [chip(a.known.state), ' Record: ' + Text.linkSentence(a.known)]), h('p', {}, [chip(a.owner.state === 'yes' ? 'yes' : a.owner.state), ' Owner: ' + (a.owner.state === 'yes' ? a.owner.value : Text.STATE[a.owner.state])]),
          h('p', { text: inside.length ? 'Exposed on: ' + inside.join('; ') : 'No inside source puts it on a ring.' })])]));
      S.A.gaps.concat(S.A.datasetGaps).forEach(function (g) { if (g.asset === a.id && !g.step) out.push(gapCard(g)); });
      if (a.telemetry.length) { out.push(h('h4', { text: 'Telemetry: emitted, collected' })); out.push(h('table', {}, a.telemetry.map(function (t) { var c = byId(S.A.components, t.component); return h('tr', {}, [h('td', {}, [chip(t.emits), chip(t.collects)]), h('td', { text: (c ? c.name : t.component) + ' ' }, [h('code', { text: t.component })])]); }))); }
      if (a.steps.length) { out.push(h('h4', { text: 'Steps against it' })); out.push(h('table', {}, a.steps.map(function (id) { var s = byId(S.A.steps, id); return h('tr', { class: 'pick', on: { click: function () { select(id); } } }, [h('td', {}, [chain(s.links)]), h('td', { text: s.technique + ' ' + s.techniqueName })]); }))); }
      out.push(h('h4', { text: 'Who said what, and when' })); out.push(claimsTable(a.id));
      return out;
    }
    function stepPanel(s, a) {
      var out = [h('h3', { text: s.technique + ' ' + s.techniqueName }), h('p', {}, ['Against ', h('a', { href: '#', text: a.name, on: { click: function (e) { e.preventDefault(); select(a.id); } } }), s.ring ? ' on the ring “' + byId(S.A.rings, s.ring).name + '”' : '']),
        s.note ? h('p', { class: 'dim', text: s.note }) : null, h('p', {}, [h('span', { class: 'kv-tag', style: 'color:' + kindColor(s.kind) + ';border-color:' + kindColor(s.kind), text: Text.KIND[s.kind][0] }), s.kind === 'covered' || s.kind === 'datasetGap' ? null : h('span', { class: 'dim', text: 'score ' + s.score })]),
        h('p', { text: Text.KIND[s.kind][1] })];
      if (s.route) { var r = byId(S.A.routes, s.route); out.push(h('p', {}, ['Along the route “' + r.name + '” (' + r.from + ' → ' + r.to + '). ', pivots('route', r.ref)])); }
      out.push(h('h4', { text: 'The chain' }));
      out.push(h('table', {}, s.links.map(function (l) {
        return h('tr', {}, [h('td', {}, [chip(l.state)]), h('td', {}, [h('b', { text: Text.LINK[l.link][0] }), h('div', { class: 'dim', text: Text.LINK[l.link][1] }), h('div', { text: Text.linkSentence(l) }),
          l.detections.length ? h('div', {}, l.detections.map(function (d) { return h('a', { href: '#', text: d + ' ', on: { click: function (e) { e.preventDefault(); select(d); } } }); })) : null])]);
      })));
      out.push(h('h4', { text: 'Data components this step needs (any one)' }));
      out.push(h('p', {}, s.needs.length ? s.needs.map(function (c) { var x = byId(S.A.components, c); return h('span', { class: 'kv-tag', text: (x ? x.name : c) + ' ' + c, title: x && x.source ? 'From ' + x.source : '' }); }) : [h('span', { class: 'kv-note', text: 'None named. ' + Text.REASON.noComponents + '.' })]));
      return out;
    }
    function detectionPanel(d) {
      var out = [h('h3', { text: d.name }), h('p', { class: 'dim', text: d.id + ' · ' + d.techniques.join(', ') })];
      out.push(h('h4', { text: 'Four things kept apart' }));
      out.push(h('table', {}, ['declared', 'deployed', 'fired', 'tested'].map(function (k) { return h('tr', {}, [h('td', {}, [chip(d[k].state)]), h('td', {}, [h('b', { text: Text.RUNG[k] }), h('div', { text: Text.linkSentence(d[k]) + (k === 'tested' && d.lastTested ? ' Newest test: ' + d.lastTested.slice(0, 10) + '.' : '') })])]); })));
      out.push(h('h4', { text: 'Reads' })); out.push(h('p', {}, d.reads.map(function (c) { var x = byId(S.A.components, c); return h('span', { class: 'kv-tag', text: (x ? x.name : c) + ' ' + c }); })));
      function names(ids) { return ids.map(function (id) { return h('a', { href: '#', text: byId(S.A.assets, id).name, style: 'margin-right:8px', on: { click: function (e) { e.preventDefault(); select(id); } } }); }); }
      out.push(h('h4', { text: 'Assets in scope that send what it reads' })); out.push(h('p', {}, d.reading.length ? names(d.reading) : ['None.']));
      out.push(h('h4', { text: 'Assets in scope that do not' })); out.push(h('p', {}, d.notReading.length ? names(d.notReading) : ['None.']));
      out.push(h('h4', { text: 'Who said what, and when' })); out.push(claimsTable(d.id));
      return out;
    }
    function renderSide() {
      side.innerHTML = '';
      var A = S.A, r = S.sel ? resolve(S.sel) : null, kids;
      if (r) {
        kids = [h('button', { class: 'kv-btn', text: '← All gaps', style: 'float:right', on: { click: function () { select(''); } } })].concat(r.kind === 'step' ? stepPanel(r.step, r.asset) : r.kind === 'asset' ? assetPanel(r.asset) : r.kind === 'detection' ? detectionPanel(r.detection)
          : [h('h3', { text: r.route.name }), h('p', { text: r.route.from + ' → ' + r.route.to + ', ring ' + r.route.ring }), pivots('route', r.route.ref), claimsTable(r.route.id)]);
      } else {
        var k = A.summary.kinds, shown = A.gaps.filter(function (g) { return S.rolled || !g.rolledUp; });
        kids = [h('h3', { text: 'Would we see it?' }), h('p', { class: 'dim', text: A.summary.steps + ' steps across ' + A.summary.assets + ' assets. ' + k.covered + ' would be seen end to end. ' + A.gaps.length + ' gaps. ' + A.datasetGaps.length + ' where no feed could tell us.' }),
          h('h4', { text: 'Gaps, most serious first' })].concat(shown.map(gapCard));
        if (shown.length !== A.gaps.length || S.rolled) kids.push(h('button', { class: 'kv-btn', text: S.rolled ? 'Hide steps on assets nobody inside knows' : 'Show ' + (A.gaps.length - shown.length) + ' more on assets nobody inside knows', on: { click: function () { S.rolled = !S.rolled; render(); } } }));
        kids.push(h('h4', { text: 'No feed could tell us' })); kids.push(h('p', { class: 'dim', text: Text.KIND.datasetGap[1] }));
        A.datasetGaps.forEach(function (g) { kids.push(gapCard(g)); });
      }
      kids.forEach(function (c) { if (c) side.appendChild(c); });
    }

    /* ---- canvas plumbing ---- */
    function canvas(w, hh) {
      var dpr = window.devicePixelRatio || 1, c = h('canvas', { style: 'width:' + w + 'px;height:' + hh + 'px' });
      c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr);
      var g = c.getContext('2d'); g.scale(dpr, dpr); g.font = '12px system-ui,sans-serif'; g.textBaseline = 'middle';
      c.addEventListener('click', function (e) { if (c.dragged) { c.dragged = false; return; } var b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, hit = null; S.hits.forEach(function (t) { if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) hit = t; }); select(hit ? hit.id : ''); });
      stage.appendChild(c);
      return { c: c, g: g, w: w, h: hh };
    }

    /* ---- rings: where each asset sits, and how far its chain holds ---- */
    function ringScene() {
      var A = S.A, levels = [], nodes = [], maxRank = 0;
      if (S.axis === 'all') { A.assets.forEach(function (a) { if (a.rank > maxRank) maxRank = a.rank; }); for (var i = 0; i <= maxRank; i++) levels.push({ rank: i, names: [] }); }
      else A.rings.filter(function (r) { return r.axis === S.axis; }).sort(function (x, y) { return x.rank - y.rank; }).forEach(function (r) { levels.push({ rank: r.rank, ring: r.id, names: [r.name] }); });
      var groups = levels.map(function () { return []; }), centre = [];
      A.assets.forEach(function (a) {
        var at = -1, e = null;
        if (S.axis === 'all') { e = a.exposure[0]; at = e ? e.rank : -1; if (e) { var nm = byId(A.rings, e.ring).name; if (levels[at].names.indexOf(nm) < 0) levels[at].names.push(nm); } }
        else a.exposure.forEach(function (x) { if (at < 0 && x.axis === S.axis) { e = x; levels.forEach(function (l, i) { if (l.ring === x.ring) at = i; }); } });
        (at < 0 ? centre : groups[at]).push(a);
      });
      var n = levels.length || 1;
      levels.forEach(function (l, i) { l.r = 1 - i * (0.66 / n); l.label = l.names.join(' / ') || 'nothing at rank ' + l.rank; });
      /* each ring is turned to the angle that keeps its assets farthest from those already placed, so labels do not pile up */
      function place(list, r) {
        var best = 0, bestGap = -1;
        for (var c = 0; c < 36 && list.length; c++) {
          var off = c * Math.PI / 18, gap = 9;
          list.forEach(function (a, j) { var t = off + j * 2 * Math.PI / list.length, x = r * Math.cos(t), z = r * Math.sin(t); nodes.forEach(function (o) { var d = Math.abs(o.x - x) / 1.6 + Math.abs(o.z - z); if (d < gap) gap = d; }); });
          if (gap > bestGap + 1e-9) { bestGap = gap; best = off; }
        }
        list.forEach(function (a, j) { var t = best + j * 2 * Math.PI / list.length; nodes.push({ id: a.id, asset: a, x: r * Math.cos(t), z: r * Math.sin(t), states: statesOf(a), ghost: a.kind === 'unknownInside', label: a.name, sel: false }); });
      }
      groups.forEach(function (list, i) { place(list, levels[i].r - 0.33 / n); });
      place(centre, centre.length > 1 ? Math.max(0.13, ((levels.length ? levels[levels.length - 1].r : 0.6) - 0.66 / n) * 0.8) : 0);
      var segs = [], p = S.path ? byId(A.paths, S.path) : null, sel = S.sel ? resolve(S.sel) : null;
      nodes.forEach(function (nd) { nd.sel = !!(sel && sel.asset && sel.asset.id === nd.id); });
      if (p) p.steps.forEach(function (s, i) { if (i) { var a = byId(nodes, p.steps[i - 1].asset), b = byId(nodes, s.asset); if (a !== b) segs.push({ a: a, b: b, seen: s.depth >= 5, n: i + 1 }); } });
      return { levels: levels, nodes: nodes, segs: segs, centreLabel: centre.length ? (S.axis === 'all' ? 'on no ring' : 'not on this axis') : '' };
    }
    function marks(g, x, y, a) {
      /* two small squares: what the outside view says, what the inside says */
      g.fillStyle = C.outside; g.strokeStyle = C.outside; g.lineWidth = 1.2;
      if (a.seenOutside) g.fillRect(x - 9, y, 7, 7); else g.strokeRect(x - 8.5, y + 0.5, 6, 6);
      g.fillStyle = C.inside; g.strokeStyle = C.inside;
      if (a.known.state === 'yes') g.fillRect(x + 2, y, 7, 7); else { g.setLineDash(a.known.state === 'unknown' ? [2, 2] : []); g.strokeRect(x + 2.5, y + 0.5, 6, 6); g.setLineDash([]); if (a.known.state === 'no') { g.beginPath(); g.moveTo(x + 2.5, y + 0.5); g.lineTo(x + 8.5, y + 6.5); g.stroke(); } }
    }
    function label(g, x, y, t, sel) { t = short(t, 24); g.textAlign = 'center'; g.font = (sel ? '600 ' : '') + '11px system-ui,sans-serif'; var tw = g.measureText(t).width; g.fillStyle = 'rgba(18,16,14,.82)'; g.fillRect(x - tw / 2 - 3, y - 7, tw + 6, 14); g.fillStyle = sel ? C.ink : '#cfc6b9'; g.fillText(t, x, y); }
    function badge(g, x, y, n) { g.beginPath(); g.arc(x, y, 8, 0, 2 * Math.PI); g.fillStyle = C.panel; g.fill(); g.strokeStyle = C.dim; g.lineWidth = 1; g.setLineDash([]); g.stroke(); g.fillStyle = C.ink; g.textAlign = 'center'; g.font = '600 10px system-ui,sans-serif'; g.fillText(String(n), x, y + 0.5); }
    function rings2d(cv, sc) {
      var g = cv.g, cx = cv.w / 2, cy = cv.h / 2 + 6, R = Math.min(cv.w, cv.h) / 2 - 46;
      sc.levels.forEach(function (l, i) {
        g.beginPath(); g.arc(cx, cy, l.r * R, 0, 2 * Math.PI); g.fillStyle = i % 2 ? '#171411' : '#1c1916'; g.fill(); g.strokeStyle = C.line; g.lineWidth = 1; g.stroke();
        badge(g, cx, cy - l.r * R, i + 1);
      });
      var inner = sc.levels.length ? (sc.levels[sc.levels.length - 1].r - 0.66 / sc.levels.length) * R : R * 0.3;
      g.beginPath(); g.arc(cx, cy, Math.max(inner, 24), 0, 2 * Math.PI); g.fillStyle = C.bg; g.fill(); g.setLineDash([3, 3]); g.strokeStyle = C.line; g.stroke(); g.setLineDash([]);
      if (sc.centreLabel) { g.fillStyle = C.dim; g.textAlign = 'center'; g.fillText(sc.centreLabel, cx, cy + Math.max(inner, 24) - 10); }
      sc.segs.forEach(function (s) {
        var ax = cx + s.a.x * R, ay = cy + s.a.z * R, bx = cx + s.b.x * R, by = cy + s.b.z * R;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineWidth = 2; g.strokeStyle = s.seen ? C.yes : C.no; g.setLineDash(s.seen ? [] : [6, 5]); g.stroke(); g.setLineDash([]);
        g.fillStyle = s.seen ? C.yes : C.no; g.font = '10px system-ui,sans-serif'; g.fillText(String(s.n), (ax + bx) / 2 + 6, (ay + by) / 2 - 6);
      });
      sc.nodes.forEach(function (nd) {
        var x = cx + nd.x * R, y = cy + nd.z * R, r0 = 8, r1 = 18;
        g.beginPath(); g.arc(x, y, r1 + 3, 0, 2 * Math.PI); g.fillStyle = C.bg; g.fill();
        nd.states.forEach(function (st, i) {
          var a0 = -Math.PI / 2 + i * Math.PI / 3 + 0.05, a1 = a0 + Math.PI / 3 - 0.1;
          g.beginPath(); g.arc(x, y, r1, a0, a1); g.arc(x, y, r0, a1, a0, true); g.closePath(); g.lineWidth = 1.5; g.setLineDash([]);
          if (st === 'yes') { g.fillStyle = C.yes; g.fill(); }
          else if (st === 'no') { g.strokeStyle = C.no; g.stroke(); g.beginPath(); g.moveTo(x + r0 * Math.cos(a0), y + r0 * Math.sin(a0)); g.lineTo(x + r1 * Math.cos(a1), y + r1 * Math.sin(a1)); g.stroke(); }
          else if (st === 'unknown') { g.strokeStyle = C.unknown; g.setLineDash([2, 2]); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.35; g.fillStyle = C.unknown; g.fill(); g.globalAlpha = 1; }
          else if (st === 'disputed') { g.strokeStyle = C.disputed; g.stroke(); g.globalAlpha = 0.5; g.fillStyle = C.disputed; g.fill(); g.globalAlpha = 1; }
          else { g.strokeStyle = C.blocked; g.setLineDash([1, 3]); g.stroke(); g.setLineDash([]); }
        });
        if (nd.ghost) { g.beginPath(); g.arc(x, y, r1 + 5, 0, 2 * Math.PI); g.strokeStyle = C.no; g.setLineDash([4, 4]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); g.fillStyle = C.no; g.textAlign = 'center'; g.font = '600 11px system-ui,sans-serif'; g.fillText('?', x, y); }
        if (nd.sel) { g.beginPath(); g.arc(x, y, r1 + 8, 0, 2 * Math.PI); g.strokeStyle = C.accent; g.lineWidth = 2; g.stroke(); }
        marks(g, x, y - r1 - 13, nd.asset); label(g, x, y + r1 + 11, nd.label, nd.sel);
        S.hits.push({ id: nd.id, x: x - r1 - 4, y: y - r1 - 14, w: 2 * r1 + 8, h: 2 * r1 + 30 });
      });
    }
    function renderRings() {
      var w = Math.max(stage.clientWidth, 420), hh = Math.max(stage.clientHeight - 4, 380), sc = ringScene(), cv = canvas(w, hh), g = cv.g;
      cv.c.style.touchAction = 'none';
      var use3d = S.three && draw3d;
      if (S.three && !draw3d && load3d && !S.note3d) { S.note3d = 'loading'; load3d(function (ok) { S.note3d = ok ? '' : 'The 3D module did not load. Showing the 2D form.'; render(); }); }
      if (use3d) {
        draw3d(g, sc, { w: w, h: hh, yaw: S.yaw, pitch: S.pitch, zoom: S.zoom }, { C: C, hits: S.hits, marks: marks, label: label, short: short, badge: badge });
        var drag = null;
        cv.c.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, moved: false }; cv.c.setPointerCapture(e.pointerId); });
        cv.c.addEventListener('pointermove', function (e) {
          if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) < 4) return;
          drag.moved = true; S.yaw = drag.yaw + dx * 0.008; S.pitch = Math.max(0.2, Math.min(1.35, drag.pitch + dy * 0.006));
          g.clearRect(0, 0, w, hh); S.hits = []; draw3d(g, sc, { w: w, h: hh, yaw: S.yaw, pitch: S.pitch, zoom: S.zoom }, { C: C, hits: S.hits, marks: marks, label: label, short: short, badge: badge }); caption();
        });
        cv.c.addEventListener('pointerup', function () { if (drag && drag.moved) cv.c.dragged = true; drag = null; });
        cv.c.addEventListener('wheel', function (e) { e.preventDefault(); S.zoom = Math.max(0.5, Math.min(2.5, S.zoom * (e.deltaY < 0 ? 1.1 : 0.9))); render(); }, { passive: false });
      } else rings2d(cv, sc);
      function caption() {
        g.textAlign = 'left'; g.fillStyle = C.dim; g.font = '12px system-ui,sans-serif';
        g.fillText(use3d ? 'Rings are exposure, the outermost the most exposed. Height is how far the chain holds. A wire frame is a link that is absent. Drag to turn.' : 'Rings are exposure, the outermost the most exposed. Six wedges, clockwise from the top: ' + LINKS.join(', ') + '.', 12, 14);
        g.fillStyle = C.outside; g.fillRect(12, 28, 7, 7); g.fillStyle = C.dim; g.fillText('an outside feed reaches it', 24, 32); g.fillStyle = C.inside; g.fillRect(190, 28, 7, 7); g.fillStyle = C.dim; g.fillText('an inside source has a record of it', 202, 32);
        sc.levels.forEach(function (l, i) { badge(g, 20, 54 + i * 20, i + 1); g.textAlign = 'left'; g.fillStyle = C.dim; g.font = '12px system-ui,sans-serif'; g.fillText(short(l.label, 70) + (i === 0 ? '  (most exposed)' : ''), 34, 54 + i * 20); });
        if (S.note3d && S.note3d !== 'loading') { g.fillStyle = C.unknown; g.textAlign = 'left'; g.fillText(S.note3d, 12, 58 + sc.levels.length * 20); }
      }
      caption();
    }

    /* ---- paths: an attack path as a row of chains ---- */
    function renderPaths() {
      var A = S.A, lane = 216, step = 124, widest = 0; A.paths.forEach(function (p) { if (p.steps.length > widest) widest = p.steps.length; });
      if (!A.paths.length) { stage.appendChild(h('div', { class: 'kv-doc' }, [h('p', { text: 'This dataset names no paths.' })])); return; }
      var w = Math.max(stage.clientWidth, widest * step + 60), cv = canvas(w, A.paths.length * lane + 30), g = cv.g;
      A.paths.forEach(function (p, pi) {
        var y0 = pi * lane + 22;
        g.textAlign = 'left'; g.fillStyle = C.ink; g.font = '600 13px system-ui,sans-serif'; g.fillText(p.name, 16, y0);
        g.fillStyle = C.dim; g.font = '12px system-ui,sans-serif';
        g.fillText(p.steps.length + ' steps. ' + (p.firstSeen < 0 ? 'No step would be detected.' : p.firstSeen === 0 ? 'The first step would be detected.' : 'The attacker takes ' + p.firstSeen + ' step' + (p.firstSeen > 1 ? 's' : '') + ' before any deployed detection reads one.') + ' ' + p.dark + ' of ' + p.steps.length + ' have no deployed detection reading them.', 16, y0 + 17);
        p.steps.forEach(function (ps, i) {
          var s = byId(A.steps, ps.id), x = 40 + i * step, top = y0 + 36, cw = 34, ch = 13;
          if (i) { g.beginPath(); g.moveTo(x - step + cw + 6, top + 40); g.lineTo(x - 8, top + 40); g.lineWidth = 2; g.strokeStyle = s.depth >= 5 ? C.yes : C.no; g.setLineDash(s.depth >= 5 ? [] : [5, 4]); g.stroke(); g.setLineDash([]);
            g.beginPath(); g.moveTo(x - 8, top + 40); g.lineTo(x - 15, top + 36); g.lineTo(x - 15, top + 44); g.closePath(); g.fillStyle = s.depth >= 5 ? C.yes : C.no; g.fill(); }
          s.links.forEach(function (l, k) { drawCell(g, x, top + (5 - k) * (ch + 1), cw, ch, l.state); });
          if (S.sel && resolve(S.sel) && resolve(S.sel).step === s) { g.strokeStyle = C.accent; g.lineWidth = 2; g.strokeRect(x - 4, top - 4, cw + 8, 6 * (ch + 1) + 6); }
          g.textAlign = 'left'; g.fillStyle = C.ink; g.font = '11px system-ui,sans-serif'; g.fillText((i + 1) + '. ' + s.technique, x - 4, top + 6 * (ch + 1) + 12);
          g.fillStyle = C.dim; g.fillText(short(s.techniqueName, 19), x - 4, top + 6 * (ch + 1) + 26); g.fillText(short(byId(A.assets, s.asset).name, 19), x - 4, top + 6 * (ch + 1) + 40);
          g.fillStyle = kindColor(s.kind); g.fillText(short(Text.KIND[s.kind][0], 19), x - 4, top + 6 * (ch + 1) + 54);
          S.hits.push({ id: s.id, x: x - 6, y: top - 6, w: step - 10, h: 150 });
        });
      });
      g.fillStyle = C.dim; g.textAlign = 'left'; g.font = '11px system-ui,sans-serif'; g.fillText('Each column is one step. Bottom to top: ' + LINKS.join(', ') + '. A dashed arrow leads into a step no deployed detection reads.', 16, A.paths.length * lane + 16);
    }

    /* ---- tables ---- */
    function table(headers, rows) { return h('table', {}, [h('tr', {}, headers.map(function (t) { return h('th', { text: t }); }))].concat(rows)); }
    function renderChains() {
      var A = S.A, sel = S.sel ? resolve(S.sel) : null, order = A.steps.slice().sort(function (x, y) { return y.score - x.score || x.depth - y.depth || (x.id < y.id ? -1 : 1); });
      stage.appendChild(h('div', { class: 'kv-doc' }, [h('p', { class: 'dim', text: 'One row per step an attacker could take: a technique against an asset. The first link that is not solid is the gap. Most serious first.' }),
        table(['Step', 'Technique', 'Asset', 'Ring'].concat(LINKS.map(function (l) { return Text.LINK[l][0]; })).concat(['What it is', 'Score']), order.map(function (s) {
          return h('tr', { class: 'pick' + (sel && sel.step === s ? ' sel' : ''), on: { click: function () { select(s.id); } } }, [h('td', {}, [h('code', { text: s.id })]), h('td', { text: s.technique + ' ' + s.techniqueName }), h('td', { text: byId(A.assets, s.asset).name }),
            h('td', { text: s.ring ? byId(A.rings, s.ring).name : '' })].concat(s.links.map(function (l) { return h('td', {}, [chip(l.state, Text.linkSentence(l))]); })).concat([h('td', { style: 'color:' + kindColor(s.kind), text: Text.KIND[s.kind][0] }), h('td', { text: s.score ? String(s.score) : '' })]));
        }))]));
    }
    function renderDetections() {
      var A = S.A, sel = S.sel ? resolve(S.sel) : null;
      stage.appendChild(h('div', { class: 'kv-doc' }, [h('p', { class: 'dim', text: 'A detection can be declared, deployed, have fired, and have been shown to fire under test. These are four different facts and each has its own sources. The last two columns are per asset: a rule existing somewhere does not mean an asset sends the log it reads.' }),
        table(['Detection', 'Techniques'].concat(['declared', 'deployed', 'fired', 'tested'].map(function (k) { return Text.RUNG[k]; })).concat(['Reads', 'Assets sending it', 'Assets not sending it']), A.detections.map(function (d) {
          return h('tr', { class: 'pick' + (sel && sel.detection === d ? ' sel' : ''), on: { click: function () { select(d.id); } } }, [h('td', { text: d.name }), h('td', { text: d.techniques.join(', ') })].concat(['declared', 'deployed', 'fired', 'tested'].map(function (k) { return h('td', {}, [chip(d[k].state, Text.linkSentence(d[k]))]); }))
            .concat([h('td', {}, [h('code', { text: d.reads.join(' ') })]), h('td', { text: String(d.reading.length) }), h('td', { style: d.notReading.length ? 'color:' + C.no : '', text: String(d.notReading.length) })]));
        }))]));
    }
    function renderSources() {
      var A = S.A, name = S.data.meta.id, eng = S.engine.name + ' ' + S.engine.version;
      var doc = h('div', { class: 'kv-doc' }, [h('p', { class: 'dim', text: 'Two vantage points. Outside-in feeds report what can be reached. Inside-out feeds report what is known, what sends telemetry and what reads it. A feed speaks for an attribute when it would list it if it were there: only then does its silence count as absence.' }),
        h('p', {}, [h('button', { class: 'kv-btn', text: 'Export provenance (JSON)', on: { click: function () { download('koveraage-' + name + '-provenance.json', JSON.stringify(Text.provenanceExport(A, S.data, eng), null, 1), 'application/json'); } } }), ' ',
          h('button', { class: 'kv-btn', text: 'Export gaps (CSV)', on: { click: function () { download('koveraage-' + name + '-gaps.csv', Text.gapsCsv(A, S.data.meta, eng), 'text/csv'); } } }), ' ',
          h('button', { class: 'kv-btn', text: 'Export brief (Markdown)', on: { click: function () { download('koveraage-' + name + '-brief.md', Text.brief(A, S.data.meta, eng), 'text/markdown'); } } }), ' ',
          h('button', { class: 'kv-btn', text: 'Export evidence gaps for Tempora (JSON)', on: { click: function () { download('koveraage-' + name + '-tempora-gaps.json', JSON.stringify(Text.temporaGaps(A), null, 1), 'application/json'); } } })]),
        h('h4', { text: 'Feeds' }), table(['Feed', 'Vantage', 'Class', 'Claims', 'Newest', 'Speaks for'], A.feeds.map(function (f) {
          return h('tr', {}, [h('td', { text: f.name }), h('td', { style: 'color:' + (f.vantage === 'outside' ? C.outside : C.inside), text: f.vantage }), h('td', { text: f.class }), h('td', { text: String(f.claims) }), h('td', { class: f.stale ? 'kv-note' : 'dim', text: f.newest.slice(0, 10) + (f.stale ? ' (stale)' : '') }), h('td', { text: f.speaksFor.join(', ') || 'nothing: its silence proves nothing' })]);
        })),
        h('h4', { text: 'Where sources disagree' }), A.disagreements.length ? table(['About', 'Attribute', 'Who said what, and when', ''], A.disagreements.map(function (d) {
          return h('tr', { class: 'pick', on: { click: function () { select(d.subject); } } }, [h('td', {}, [h('code', { text: d.subject })]), h('td', {}, [h('code', { text: d.attribute })]), h('td', { text: d.values.map(function (v) { return v.feed + ': ' + String(v.value) + ' (' + v.observedAt.slice(0, 10) + ')'; }).join('; ') }), h('td', { text: d.resolved ? 'decided by a person' : 'undecided' })]);
        })) : h('p', { text: 'Nowhere.' }),
        h('h4', { text: 'Rings' }), table(['Ring', 'Axis', 'Rank', 'Weight', ''], A.rings.map(function (r) { return h('tr', {}, [h('td', { text: r.name }), h('td', { text: r.axis }), h('td', { text: String(r.rank) }), h('td', { text: String(EngineJS.vocabulary.ringWeights[r.rank] || 1) }), h('td', { class: 'dim', text: r.core ? 'core' : 'from this dataset' })]); }))]);
      stage.appendChild(doc);
    }
    function renderProblems() {
      stage.appendChild(h('div', { class: 'kv-doc' }, [h('h3', { text: 'This dataset does not meet the input contract' }), h('p', { class: 'dim', text: 'Every problem is listed, each with the path to it. Nothing is analysed until there are none.' }),
        table(['Path', 'Problem'], S.A.problems.map(function (p) { return h('tr', {}, [h('td', {}, [h('code', { text: p.path || '(root)' })]), h('td', { text: p.message })]); }))]));
      side.innerHTML = ''; side.appendChild(h('p', { class: 'dim', text: S.A.problems.length + ' problems.' }));
    }
    function render() {
      S.hits = []; stage.innerHTML = '';
      renderHead(); renderFoot();
      if (!S.A) { stage.appendChild(h('div', { class: 'kv-doc' }, [h('p', { text: 'No dataset.' })])); side.innerHTML = ''; emit(); return; }
      if (!S.A.ok) { renderProblems(); emit(); return; }
      var v = byId(views, S.view) || views[0]; S.view = v.id;
      v.render({ stage: stage, analysis: S.A, dataset: S.data, select: select, h: h, selected: S.sel });
      renderSide(); emit();
    }
    views.length = 0;
    [{ id: 'rings', label: 'Rings', title: 'Exposure against how far each chain holds', rings: true, render: renderRings }, { id: 'chains', label: 'Chains', title: 'Every step and its six links', render: renderChains }, { id: 'paths', label: 'Paths', title: 'Attack paths, lit where they would be seen', render: renderPaths },
      { id: 'detections', label: 'Detections', title: 'Declared, deployed, fired, tested', render: renderDetections }, { id: 'sources', label: 'Sources', title: 'Feeds, disagreements and exports', render: renderSources }].concat(Koveraage.extraViews).forEach(function (v) { views.push(v); });
    var resizeTimer = null;
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { if (S.A && S.A.ok && (S.view === 'rings' || S.view === 'paths')) { S.hits = []; stage.innerHTML = ''; byId(views, S.view).render({}); } }, 120); }).observe(stage);
    var app = { select: select, setView: setView, setDataset: setDataset, setEngine: setEngine, render: render, state: function () { return { dataset: S.data && S.data.meta.id, view: S.view, select: S.sel, mode: S.three ? '3d' : '2d', axis: S.axis, path: S.path, engine: S.engine.name }; },
      analysis: function () { return S.A; }, engine: function () { return S.engine; }, set: function (k, v) { S[k] = v; render(); } };
    function begin() { setDataset(opts.dataset || 0); return app; }
    var ready;
    if (opts.wasmBytes && opts.engine !== 'javascript' && typeof WebAssembly !== 'undefined') {
      ready = WasmLoader.create(opts.wasmBytes).then(function (w) { S.engines.webassembly = w; S.engine = w; return begin(); }, function (e) { S.note = 'WebAssembly did not load: ' + (e && e.message ? e.message : 'unknown reason'); return begin(); });
    } else { if (opts.engine !== 'javascript') S.note = opts.wasmBytes ? 'WebAssembly is not available here' : ''; ready = Promise.resolve().then(begin); }
    app.ready = ready;
    return app;
  }
  var Koveraage = { version: VERSION, mount: mount, colors: C, drawCell: drawCell, logo: '', extraViews: [],
    /* an extra view: { id, label, title, render(ctx) } where ctx has stage, analysis, dataset, select and h */
    registerView: function (v) { Koveraage.extraViews.push(v); },
    /* the 3D form of the rings view: draw(g, scene, camera, helpers). Loaded on demand. */
    register3D: function (fn) { draw3d = fn; }, set3DLoader: function (fn) { load3d = fn; } };
  return Koveraage;
});
