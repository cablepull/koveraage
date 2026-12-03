/*! koveraage engine (JavaScript reference). Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* Pure computation over one dataset. No DOM, no state between calls. The WebAssembly engine must give the same answers. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KoveraageEngineJS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ENGINE_VERSION = '0.1.1';
  var CONTRACT = '1';

  /* ---- vocabulary. docs/ontology.json is generated from these. ---- */
  var LINKS = ['exposed', 'emitted', 'collected', 'retained', 'detected', 'validated'];
  var STATES = ['yes', 'no', 'unknown', 'disputed', 'blocked'];
  var CLASSES = ['attackSurface', 'controlPlane', 'identityAndAccess', 'runtimeSensor', 'eventStore', 'detectionCatalogue', 'detectionTest', 'derivedAnalyzer', 'declaredRecord'];
  var VANTAGES = ['outside', 'inside'];
  var RUNGS = ['declared', 'deployed', 'fired', 'tested'];
  var ASSET_ATTRS = ['exists', 'owner', 'exposure'];
  var COMPONENT_ATTRS = ['emits', 'collects', 'retains'];
  var SPEAKS = ['exists', 'owner', 'exposure', 'emits', 'collects', 'retains', 'declared', 'deployed', 'fired', 'tested'];
  /* core rings: [id, name, axis, rank]. Rank 0 is the most exposed ring of its axis. A dataset may add rings and axes. */
  var CORE_RINGS = [
    ['internet', 'Internet', 'network', 0], ['partner', 'Partner or vendor connection', 'network', 1], ['foothold', 'From a compromised workstation', 'network', 2],
    ['internal', 'Internal servers only', 'network', 3], ['isolated', 'Isolated segment', 'network', 4],
    ['anonymous', 'No identity needed', 'access', 0], ['external', 'An outside identity', 'access', 1], ['workforce', 'Any workforce identity', 'access', 2], ['privileged', 'A privileged identity', 'access', 3]
  ];
  /* gap kinds: [kind, weight, finding]. Order here is the order of seriousness. */
  var KINDS = [
    ['unknownInside', 10, true], ['silent', 8, true], ['uncollected', 7, true], ['unread', 6, true], ['unretained', 5, true], ['unproven', 4, true],
    ['missedOutside', 3, true], ['disputed', 2, true], ['datasetGap', 0, false], ['notExposed', 0, false], ['covered', 0, false]
  ];
  var RING_WEIGHT = [5, 4, 3, 2, 1];
  var REASONS = ['', 'noComponents', 'noRing', 'shortRetention', 'noRetention', 'readsMissing', 'outOfScope', 'noDetection', 'noCatalogue', 'notDeployed', 'deploymentUnknown', 'neverTested', 'testFailed', 'testStale', 'testUnknown'];

  /* ---- small helpers, written so the Rust engine can mirror them line for line ---- */
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isStr(v) { return typeof v === 'string' && v.length > 0; }
  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0 && v < 1e9; }
  function has(list, x) { for (var i = 0; i < list.length; i++) if (list[i] === x) return true; return false; }
  function push(list, x) { if (!has(list, x)) list.push(x); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function show(v) { return typeof v === 'string' ? v : v === undefined ? '(missing)' : '(not a string)'; }
  function sortStr(list) { return list.sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }); }
  /* Timestamps are exactly YYYY-MM-DDTHH:MM:SSZ. Returns seconds since 1970, or -1. */
  function stamp(t) {
    if (typeof t !== 'string' || t.length !== 20) return -1;
    var pat = 'dddd-dd-ddTdd:dd:ddZ';
    for (var i = 0; i < 20; i++) { var c = t.charCodeAt(i); if (pat.charAt(i) === 'd') { if (c < 48 || c > 57) return -1; } else if (t.charAt(i) !== pat.charAt(i)) return -1; }
    var y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8, 10), hh = +t.slice(11, 13), mm = +t.slice(14, 16), ss = +t.slice(17, 19);
    if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59 || ss > 59) return -1;
    var yy = m <= 2 ? y - 1 : y, era = Math.floor(yy / 400), yoe = yy - era * 400, mp = (m + 9) % 12;
    var doy = Math.floor((153 * mp + 2) / 5) + d - 1, doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    return (era * 146097 + doe - 719468) * 86400 + hh * 3600 + mm * 60 + ss;
  }

  /* ---- validation: every problem, each with a path ---- */
  function validate(ds) {
    var P = [];
    function bad(path, message) { P.push({ path: path, message: message }); }
    if (!isObj(ds)) { bad('', 'the dataset must be a JSON object'); return P; }
    if (ds.koveraage !== CONTRACT) bad('koveraage', 'must be the string "' + CONTRACT + '", the input contract version');
    if (!isObj(ds.meta)) bad('meta', 'must be an object');
    else {
      if (!isStr(ds.meta.id)) bad('meta.id', 'must be a non-empty string');
      if (stamp(ds.meta.asOf) < 0) bad('meta.asOf', 'must be a UTC timestamp like 2026-12-01T12:00:00Z');
      ['retentionDays', 'validationDays', 'staleDays'].forEach(function (k) { if (ds.meta[k] !== undefined && !isInt(ds.meta[k])) bad('meta.' + k, 'must be a whole number of days'); });
    }
    var NAMES = ['rings', 'boundaries', 'feeds', 'components', 'techniques', 'assets', 'routes', 'steps', 'paths', 'detections', 'claims', 'adjudications'];
    var ids = {};
    NAMES.forEach(function (name) {
      ids[name] = [];
      var list = ds[name];
      if (list === undefined) { if (name === 'feeds' || name === 'assets') bad(name, 'is required and must be an array'); return; }
      if (!Array.isArray(list)) { bad(name, 'must be an array'); return; }
      if (name === 'claims' || name === 'adjudications') return;
      list.forEach(function (x, i) {
        var p = name + '[' + i + ']';
        if (!isObj(x)) { bad(p, 'must be an object'); return; }
        if (!isStr(x.id)) { bad(p + '.id', 'must be a non-empty string'); return; }
        if (has(ids[name], x.id)) bad(p + '.id', 'is used twice: ' + x.id); else ids[name].push(x.id);
      });
    });
    ids.assets.forEach(function (id) { if (has(ids.routes, id) || has(ids.detections, id)) bad('assets', 'the id ' + id + ' is also a route or a detection; claims could not tell them apart'); });
    ids.routes.forEach(function (id) { if (has(ids.detections, id)) bad('routes', 'the id ' + id + ' is also a detection; claims could not tell them apart'); });
    var ringIds = CORE_RINGS.map(function (r) { return r[0]; }).concat(ids.rings);
    function each(name, fn) { arr(ds[name]).forEach(function (x, i) { if (isObj(x)) fn(x, name + '[' + i + ']'); }); }
    function refs(v, known, p, what, required) {
      if (v === undefined) { if (required) bad(p, 'is required and must be an array'); return; }
      if (!Array.isArray(v)) { bad(p, 'must be an array'); return; }
      v.forEach(function (x, i) { if (!has(known, x)) bad(p + '[' + i + ']', 'is not a known ' + what + ': ' + show(x)); });
    }
    function scope(s, p) {
      if (s === undefined) return;
      if (!isObj(s)) { bad(p, 'must be an object: {"all": true}, {"boundaries": [...]} or {"assets": [...]}'); return; }
      if (s.all !== undefined && s.all !== true) bad(p + '.all', 'must be true when present');
      if (s.boundaries !== undefined) refs(s.boundaries, ids.boundaries, p + '.boundaries', 'boundary', false);
      if (s.assets !== undefined) refs(s.assets, ids.assets, p + '.assets', 'asset', false);
      if (s.all === undefined && s.boundaries === undefined && s.assets === undefined) bad(p, 'names nothing: give all, boundaries or assets');
    }
    each('rings', function (x, p) {
      if (!isStr(x.axis)) bad(p + '.axis', 'must be a non-empty string');
      if (!isInt(x.rank)) bad(p + '.rank', 'must be a whole number, 0 for the most exposed ring of its axis');
    });
    each('boundaries', function (x, p) { if (x.parent !== undefined && !has(ids.boundaries, x.parent)) bad(p + '.parent', 'is not a known boundary: ' + show(x.parent)); });
    each('feeds', function (x, p) {
      if (!has(CLASSES, x.class)) bad(p + '.class', 'must be one of ' + CLASSES.join(', '));
      if (!has(VANTAGES, x.vantage)) bad(p + '.vantage', 'must be outside or inside');
      if (x.speaksFor !== undefined && !Array.isArray(x.speaksFor)) bad(p + '.speaksFor', 'must be an array');
      arr(x.speaksFor).forEach(function (s, i) {
        var q = p + '.speaksFor[' + i + ']';
        if (!isObj(s)) { bad(q, 'must be an object'); return; }
        if (!has(SPEAKS, s.attribute)) bad(q + '.attribute', 'must be one of ' + SPEAKS.join(', '));
        scope(s.scope, q + '.scope');
        if (s.components !== undefined) refs(s.components, ids.components, q + '.components', 'component', false);
        if (s.rings !== undefined) refs(s.rings, ringIds, q + '.rings', 'ring', false);
      });
    });
    each('techniques', function (x, p) { refs(x.components, ids.components, p + '.components', 'component', false); });
    each('assets', function (x, p) { if (x.boundary !== undefined && !has(ids.boundaries, x.boundary)) bad(p + '.boundary', 'is not a known boundary: ' + show(x.boundary)); });
    each('routes', function (x, p) {
      if (!has(ids.assets, x.to)) bad(p + '.to', 'is not a known asset: ' + show(x.to));
      if (!isStr(x.from)) bad(p + '.from', 'must be a non-empty string: an asset id or a name for where the route starts');
      if (!has(ringIds, x.ring)) bad(p + '.ring', 'is not a known ring: ' + show(x.ring));
    });
    each('steps', function (x, p) {
      if (!has(ids.techniques, x.technique)) bad(p + '.technique', 'is not a known technique: ' + show(x.technique));
      if (!has(ids.assets, x.asset)) bad(p + '.asset', 'is not a known asset: ' + show(x.asset));
      if (x.route !== undefined && !has(ids.routes, x.route)) bad(p + '.route', 'is not a known route: ' + show(x.route));
      if (x.needs !== undefined) refs(x.needs, ids.components, p + '.needs', 'component', false);
      if (x.from !== undefined) refs(x.from, ids.steps, p + '.from', 'step', false);
    });
    each('paths', function (x, p) { refs(x.steps, ids.steps, p + '.steps', 'step', true); });
    each('detections', function (x, p) {
      refs(x.techniques, ids.techniques, p + '.techniques', 'technique', true);
      refs(x.reads, ids.components, p + '.reads', 'component', true);
      scope(x.scope, p + '.scope');
    });
    function claimShape(x, p, timeKey) {
      var kind = has(ids.assets, x.subject) ? 'asset' : has(ids.routes, x.subject) ? 'route' : has(ids.detections, x.subject) ? 'detection' : '';
      if (!kind) { bad(p + '.subject', 'is not a known asset, route or detection: ' + show(x.subject)); return; }
      if (stamp(x[timeKey]) < 0) bad(p + '.' + timeKey, 'must be a UTC timestamp like 2026-12-01T12:00:00Z');
      var a = typeof x.attribute === 'string' ? x.attribute : '', cut = a.indexOf(':'), head = cut < 0 ? a : a.slice(0, cut), comp = cut < 0 ? '' : a.slice(cut + 1), v = x.value;
      if (kind === 'detection') {
        if (!has(RUNGS, a)) { bad(p + '.attribute', 'for a detection must be one of ' + RUNGS.join(', ')); return; }
        if (a === 'tested') { if (v !== 'pass' && v !== 'fail') bad(p + '.value', 'for tested must be "pass" or "fail"'); }
        else if (typeof v !== 'boolean') bad(p + '.value', 'must be true or false');
      } else if (kind === 'route') {
        if (a !== 'exists') { bad(p + '.attribute', 'for a route must be exists'); return; }
        if (typeof v !== 'boolean') bad(p + '.value', 'must be true or false');
      } else if (has(COMPONENT_ATTRS, head) && cut >= 0) {
        if (!has(ids.components, comp)) { bad(p + '.attribute', 'names an unknown component: ' + comp); return; }
        if (head === 'retains') { if (!isInt(v)) bad(p + '.value', 'for retains must be a whole number of days'); }
        else if (typeof v !== 'boolean') bad(p + '.value', 'must be true or false');
      } else if (a === 'exists') { if (typeof v !== 'boolean') bad(p + '.value', 'must be true or false'); }
      else if (a === 'owner') { if (!isStr(v)) bad(p + '.value', 'for owner must be a non-empty string'); }
      else if (a === 'exposure') { if (!has(ringIds, v)) bad(p + '.value', 'for exposure must be a known ring: ' + show(v)); }
      else bad(p + '.attribute', 'for an asset must be exists, owner, exposure, or emits:, collects: or retains: followed by a component id');
    }
    each('claims', function (x, p) { if (!has(ids.feeds, x.feed)) bad(p + '.feed', 'is not a known feed: ' + show(x.feed)); claimShape(x, p, 'observedAt'); });
    each('adjudications', function (x, p) { if (!isStr(x.author)) bad(p + '.author', 'must be a non-empty string'); claimShape(x, p, 'decidedAt'); });
    ['claims', 'adjudications'].forEach(function (name) { arr(ds[name]).forEach(function (x, i) { if (!isObj(x)) bad(name + '[' + i + ']', 'must be an object'); }); });
    return P;
  }

  /* ---- analysis. Runs only on a dataset with no problems. ---- */
  function analyze(ds) {
    var problems = validate(ds);
    if (problems.length) return { version: ENGINE_VERSION, contract: CONTRACT, ok: false, problems: problems };
    var meta = ds.meta, asOf = stamp(meta.asOf);
    var retentionDays = meta.retentionDays === undefined ? 90 : meta.retentionDays, validationDays = meta.validationDays === undefined ? 180 : meta.validationDays, staleDays = meta.staleDays === undefined ? 30 : meta.staleDays;
    var feeds = arr(ds.feeds), assets = arr(ds.assets), routes = arr(ds.routes), steps = arr(ds.steps), detections = arr(ds.detections), claims = arr(ds.claims), adjud = arr(ds.adjudications);
    var boundaries = arr(ds.boundaries), techniques = arr(ds.techniques), components = arr(ds.components), paths = arr(ds.paths);
    function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

    var rings = CORE_RINGS.map(function (r) { return { id: r[0], name: r[1], axis: r[2], rank: r[3], core: true }; });
    arr(ds.rings).forEach(function (r) {
      var mine = { id: r.id, name: typeof r.name === 'string' ? r.name : r.id, axis: r.axis, rank: r.rank, core: false }, at = -1;
      for (var i = 0; i < rings.length; i++) if (rings[i].id === r.id) at = i;
      if (at < 0) rings.push(mine); else rings[at] = mine;
    });
    function ring(id) { return find(rings, id); }

    /* does a scope cover an asset? */
    function covers(scope, asset) {
      if (scope === undefined || scope.all === true) return true;
      if (has(arr(scope.assets), asset.id)) return true;
      var b = asset.boundary, guard = 0, wanted = arr(scope.boundaries);
      while (typeof b === 'string' && guard < 32) { if (has(wanted, b)) return true; var parent = find(boundaries, b); b = parent ? parent.parent : undefined; guard++; }
      return false;
    }
    /* feeds that would know: they speak for this attribute, this component or ring, and this asset */
    function speakers(attribute, detail, asset, vantage) {
      var out = [];
      feeds.forEach(function (f) {
        if (vantage && f.vantage !== vantage) return;
        arr(f.speaksFor).forEach(function (s) {
          if (s.attribute !== attribute) return;
          if (detail && s.components !== undefined && !has(s.components, detail)) return;
          if (detail && s.rings !== undefined && !has(s.rings, detail)) return;
          if (asset && !covers(s.scope, asset)) return;
          push(out, f.id);
        });
      });
      return sortStr(out);
    }
    /* the newest claim per feed for one subject and attribute */
    function latest(subject, attribute, vantage) {
      var out = [];
      claims.forEach(function (c) {
        if (c.subject !== subject || c.attribute !== attribute) return;
        if (vantage && find(feeds, c.feed).vantage !== vantage) return;
        var t = stamp(c.observedAt), at = -1;
        for (var i = 0; i < out.length; i++) if (out[i].feed === c.feed) at = i;
        if (at < 0) out.push({ feed: c.feed, value: c.value, at: t, observedAt: c.observedAt }); else if (t >= out[at].at) out[at] = { feed: c.feed, value: c.value, at: t, observedAt: c.observedAt };
      });
      return out.sort(function (a, b) { return a.feed < b.feed ? -1 : a.feed > b.feed ? 1 : 0; });
    }
    function decided(subject, attribute) {
      var best = null;
      adjud.forEach(function (a) { if (a.subject === subject && a.attribute === attribute && (!best || stamp(a.decidedAt) >= stamp(best.decidedAt))) best = a; });
      return best;
    }
    var disagreements = [];
    function disagree(subject, attribute, got, resolved) {
      for (var i = 0; i < disagreements.length; i++) if (disagreements[i].subject === subject && disagreements[i].attribute === attribute) return;
      disagreements.push({ subject: subject, attribute: attribute, resolved: resolved, values: got.map(function (g) { return { feed: g.feed, value: g.value, observedAt: g.observedAt }; }) });
    }
    function isStale(got) { var newest = -1; got.forEach(function (g) { if (g.at > newest) newest = g.at; }); return newest >= 0 && asOf - newest > staleDays * 86400; }
    /* A yes or no question about one subject. who: the feeds that would know if the answer were yes. */
    function truth(subject, attribute, who, vantage) {
      var got = latest(subject, attribute, vantage), yes = [], no = [];
      got.forEach(function (g) { if (g.value === true) yes.push(g.feed); else if (g.value === false) no.push(g.feed); });
      var d = decided(subject, attribute);
      if (yes.length && no.length) {
        disagree(subject, attribute, got, !!d);
        if (!d) return { state: 'disputed', proof: '', feeds: sortStr(yes.concat(no)), stale: isStale(got) };
      }
      if (d && typeof d.value === 'boolean') return { state: d.value ? 'yes' : 'no', proof: 'decision', feeds: d.value ? yes : no, stale: false };
      if (yes.length) return { state: 'yes', proof: 'claim', feeds: yes, stale: isStale(got) };
      if (no.length) return { state: 'no', proof: 'claim', feeds: no, stale: isStale(got) };
      if (who.length) return { state: 'no', proof: 'silence', feeds: who, stale: false };
      return { state: 'unknown', proof: '', feeds: [], stale: false };
    }
    /* any yes wins, then a dispute, then proven absence only if every part is proven absent */
    function combine(parts) {
      var out = { state: 'unknown', proof: '', feeds: [], stale: false, yes: [] }, allNo = parts.length > 0, anyDisputed = false, anyClaim = false;
      parts.forEach(function (p) {
        if (p.r.state === 'yes') { out.yes.push(p.id); p.r.feeds.forEach(function (f) { push(out.feeds, f); }); if (p.r.stale) out.stale = true; }
        if (p.r.state !== 'no') allNo = false; else if (p.r.proof !== 'silence') anyClaim = true;
        if (p.r.state === 'disputed') anyDisputed = true;
      });
      if (out.yes.length) { out.state = 'yes'; out.proof = 'claim'; sortStr(out.feeds); return out; }
      out.stale = false;
      if (anyDisputed) { out.state = 'disputed'; parts.forEach(function (p) { if (p.r.state === 'disputed') p.r.feeds.forEach(function (f) { push(out.feeds, f); }); }); sortStr(out.feeds); return out; }
      if (allNo) { out.state = 'no'; out.proof = anyClaim ? 'claim' : 'silence'; parts.forEach(function (p) { p.r.feeds.forEach(function (f) { push(out.feeds, f); }); }); sortStr(out.feeds); }
      return out;
    }
    function link(name, r, reason, comps, dets) { return { link: name, state: r.state, proof: r.proof || '', reason: reason || '', feeds: r.feeds || [], stale: !!r.stale, components: comps || [], detections: dets || [] }; }
    var BLOCKED = { state: 'blocked', proof: '', feeds: [], stale: false };

    /* ---- routes ---- */
    var routeOut = routes.map(function (r) {
      var t = truth(r.id, 'exists', [], '');
      return { id: r.id, name: typeof r.name === 'string' ? r.name : r.id, from: r.from, to: r.to, ring: r.ring, ref: typeof r.ref === 'string' ? r.ref : '', exists: t.state, feeds: t.feeds };
    });

    /* ---- detections: four rungs kept apart ---- */
    var detOut = detections.map(function (d) {
      var declared = truth(d.id, 'declared', speakers('declared', '', null, ''), ''), deployed = truth(d.id, 'deployed', speakers('deployed', '', null, ''), ''), fired = truth(d.id, 'fired', speakers('fired', '', null, ''), '');
      var tests = latest(d.id, 'tested', ''), newest = null;
      tests.forEach(function (t) { if (!newest || t.at > newest.at) newest = t; });
      var tested = { state: 'unknown', proof: '', feeds: [], stale: false }, why = 'testUnknown';
      if (newest) {
        tested.feeds = [newest.feed]; tested.proof = 'claim';
        if (newest.value !== 'pass') { tested.state = 'no'; why = 'testFailed'; }
        else if (asOf - newest.at > validationDays * 86400) { tested.state = 'no'; why = 'testStale'; }
        else { tested.state = 'yes'; why = ''; }
      } else { var who = speakers('tested', '', null, ''); if (who.length) { tested = { state: 'no', proof: 'silence', feeds: who, stale: false }; why = 'neverTested'; } }
      var rung = 0; [declared, deployed, fired, tested].forEach(function (r, i) { if (r.state === 'yes') rung = i + 1; });
      return { id: d.id, name: typeof d.name === 'string' ? d.name : d.id, techniques: d.techniques, reads: d.reads, declared: link('declared', declared), deployed: link('deployed', deployed), fired: link('fired', fired),
        tested: link('tested', tested, why), lastTested: newest ? newest.observedAt : '', rung: rung, reading: [], notReading: [] };
    });

    /* ---- assets ---- */
    var gaps = [], datasetGaps = [];
    function kindWeight(kind) { for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === kind) return KINDS[i][1]; return 0; }
    function kindIndex(kind) { for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === kind) return i; return KINDS.length; }
    function ringWeight(rank) { return rank < 0 ? 1 : rank < RING_WEIGHT.length ? RING_WEIGHT[rank] : 1; }
    var assetOut = assets.map(function (a) {
      var known = truth(a.id, 'exists', speakers('exists', '', a, 'inside'), 'inside');
      var owners = latest(a.id, 'owner', ''), names = [], od = decided(a.id, 'owner'), owner = { state: 'unknown', value: '', feeds: [] };
      owners.forEach(function (o) { push(names, o.value); push(owner.feeds, o.feed); });
      if (od && typeof od.value === 'string') { owner.state = 'yes'; owner.value = od.value; if (names.length > 1) disagree(a.id, 'owner', owners, true); }
      else if (names.length > 1) { owner.state = 'disputed'; disagree(a.id, 'owner', owners, false); }
      else if (names.length === 1) { owner.state = 'yes'; owner.value = names[0]; }
      else { owner.feeds = speakers('owner', '', a, ''); if (owner.feeds.length) owner.state = 'no'; }
      /* exposure: every ring any feed or route puts this asset on */
      var exposure = [];
      function onRing(id) { for (var i = 0; i < exposure.length; i++) if (exposure[i].ring === id) return exposure[i]; var r = ring(id), e = { ring: id, axis: r.axis, rank: r.rank, outside: [], inside: [], routes: [] }; exposure.push(e); return e; }
      claims.forEach(function (c) { if (c.subject === a.id && c.attribute === 'exposure') { var f = find(feeds, c.feed); push(f.vantage === 'outside' ? onRing(c.value).outside : onRing(c.value).inside, c.feed); } });
      routeOut.forEach(function (r) { if (r.to === a.id && r.exists !== 'no') push(onRing(r.ring).routes, r.id); });
      exposure.forEach(function (e) { sortStr(e.outside); sortStr(e.inside); sortStr(e.routes); });
      exposure.sort(function (x, y) { return x.rank !== y.rank ? x.rank - y.rank : x.ring < y.ring ? -1 : x.ring > y.ring ? 1 : 0; });
      var seenOutside = false; exposure.forEach(function (e) { if (e.outside.length) seenOutside = true; });
      /* telemetry: every component any feed mentions for this asset */
      var comps = [];
      claims.forEach(function (c) { if (c.subject !== a.id) return; var cut = c.attribute.indexOf(':'); if (cut > 0) push(comps, c.attribute.slice(cut + 1)); });
      sortStr(comps);
      var emitsAny = false;
      var telemetry = comps.map(function (c) {
        var e = truth(a.id, 'emits:' + c, speakers('emits', c, a, ''), ''), k = truth(a.id, 'collects:' + c, speakers('collects', c, a, ''), '');
        if (e.state === 'yes') emitsAny = true;
        return { component: c, emits: e.state, collects: k.state };
      });
      var out = { id: a.id, name: typeof a.name === 'string' ? a.name : a.id, type: typeof a.type === 'string' ? a.type : '', boundary: typeof a.boundary === 'string' ? a.boundary : '', ref: typeof a.ref === 'string' ? a.ref : '',
        known: link('exists', known), owner: owner, exposure: exposure, rank: exposure.length ? exposure[0].rank : -1, ring: exposure.length ? exposure[0].ring : '', seenOutside: seenOutside,
        telemetry: telemetry, steps: [], kind: '', score: 0, depth: -1 };
      if (seenOutside && known.state === 'no' && owner.state !== 'yes' && !emitsAny) {
        var e0 = null; exposure.forEach(function (e) { if (!e0 && e.outside.length) e0 = e; });
        out.kind = 'unknownInside';
        gaps.push({ id: 'gap:' + a.id + ':unknownInside', kind: 'unknownInside', asset: a.id, step: '', technique: '', link: 'exposed', reason: '', proof: known.proof, ring: e0.ring, rank: e0.rank, score: kindWeight('unknownInside') * ringWeight(e0.rank),
          feeds: sortStr(e0.outside.concat(known.feeds.filter(function (f) { return !has(e0.outside, f); }))), fired: false, rolledUp: false });
      }
      /* the outside view missed a ring the inside knows about, and an outside feed speaks for that ring here */
      exposure.forEach(function (e) {
        if (e.outside.length || (!e.inside.length && !e.routes.length)) return;
        var who = speakers('exposure', e.ring, a, 'outside');
        if (who.length) gaps.push({ id: 'gap:' + a.id + ':missedOutside:' + e.ring, kind: 'missedOutside', asset: a.id, step: '', technique: '', link: 'exposed', reason: '', proof: 'silence', ring: e.ring, rank: e.rank,
          score: kindWeight('missedOutside') * ringWeight(e.rank), feeds: sortStr(who.concat(e.inside.filter(function (f) { return !has(who, f); }))), fired: false, rolledUp: false });
      });
      return out;
    });

    /* ---- steps: the chain, and the first link that is not yes ---- */
    var stepOut = steps.map(function (s) {
      var a = find(assets, s.asset), ao = find(assetOut, s.asset), tech = find(techniques, s.technique);
      var needs = sortStr((s.needs !== undefined ? s.needs : arr(tech.components)).filter(function (c, i, all) { return all.indexOf(c) === i; }));
      var links = [];
      /* 1. exposed */
      var best = ao.exposure.length ? ao.exposure[0] : null, viaRoute = s.route !== undefined ? find(routeOut, s.route) : null;
      if (viaRoute && viaRoute.exists !== 'no') { var rr = ring(viaRoute.ring); if (!best || rr.rank < best.rank) best = { ring: rr.id, axis: rr.axis, rank: rr.rank, outside: [], inside: [], routes: [viaRoute.id] }; }
      var ex;
      if (best) ex = { state: 'yes', proof: 'claim', feeds: sortStr(best.outside.concat(best.inside.filter(function (f) { return !has(best.outside, f); }))), stale: false };
      else { var who = speakers('exposure', '', a, ''); ex = who.length ? { state: 'no', proof: 'silence', feeds: who, stale: false } : { state: 'unknown', proof: '', feeds: [], stale: false }; }
      links.push(link('exposed', ex, best ? '' : 'noRing', [], []));
      /* 2. emitted, 3. collected, 4. retained */
      var em = combine(needs.map(function (c) { return { id: c, r: truth(a.id, 'emits:' + c, speakers('emits', c, a, ''), '') }; }));
      links.push(link('emitted', em, needs.length ? '' : 'noComponents', em.yes, []));
      var co = em.state === 'yes' ? combine(em.yes.map(function (c) { return { id: c, r: truth(a.id, 'collects:' + c, speakers('collects', c, a, ''), '') }; })) : null;
      links.push(co ? link('collected', co, '', co.yes, []) : link('collected', BLOCKED, '', [], []));
      var collected = co && co.state === 'yes' ? co.yes : [];
      if (collected.length) {
        var short = false;
        var re = combine(collected.map(function (c) {
          var got = latest(a.id, 'retains:' + c, ''), ok = [], low = [];
          got.forEach(function (g) { if (g.value >= retentionDays) ok.push(g.feed); else low.push(g.feed); });
          if (ok.length && low.length) { disagree(a.id, 'retains:' + c, got, false); return { id: c, r: { state: 'disputed', proof: '', feeds: sortStr(ok.concat(low)), stale: false } }; }
          if (ok.length) return { id: c, r: { state: 'yes', proof: 'claim', feeds: ok, stale: isStale(got) } };
          if (low.length) { short = true; return { id: c, r: { state: 'no', proof: 'claim', feeds: low, stale: false } }; }
          var who = speakers('retains', c, a, '');
          return { id: c, r: who.length ? { state: 'no', proof: 'silence', feeds: who, stale: false } : { state: 'unknown', proof: '', feeds: [], stale: false } };
        }));
        links.push(link('retained', re, re.state === 'no' ? (short ? 'shortRetention' : 'noRetention') : '', re.yes, []));
      } else links.push(link('retained', BLOCKED, '', [], []));
      /* 5. detected: a deployed detection for this technique, in scope, that reads something this asset sends */
      var inScope = [], reading = [], anyForTechnique = false;
      detections.forEach(function (d) {
        if (!has(d.techniques, s.technique)) return;
        anyForTechnique = true;
        if (!covers(d.scope, a)) return;
        inScope.push(d.id);
        var reads = false; d.reads.forEach(function (c) { if (has(collected, c)) reads = true; });
        var o = find(detOut, d.id);
        if (reads) { reading.push(d.id); push(o.reading, a.id); } else push(o.notReading, a.id);
      });
      var live = [], de, why = '';
      if (!collected.length) de = BLOCKED;
      else if (!reading.length) {
        if (inScope.length) { de = { state: 'no', proof: 'claim', feeds: [], stale: false }; why = 'readsMissing'; }
        else if (anyForTechnique) { de = { state: 'no', proof: 'claim', feeds: [], stale: false }; why = 'outOfScope'; }
        else { var cat = speakers('declared', '', null, ''); if (cat.length) { de = { state: 'no', proof: 'silence', feeds: cat, stale: false }; why = 'noDetection'; } else { de = { state: 'unknown', proof: '', feeds: [], stale: false }; why = 'noCatalogue'; } }
      } else {
        de = combine(reading.map(function (id) { var o = find(detOut, id); return { id: id, r: { state: o.deployed.state, proof: o.deployed.proof, feeds: o.deployed.feeds, stale: o.deployed.stale } }; }));
        live = de.yes;
        if (de.state === 'no') why = 'notDeployed'; else if (de.state === 'unknown') why = 'deploymentUnknown';
      }
      links.push(link('detected', de, why, [], de.state === 'yes' ? live : reading.length ? reading : inScope));
      /* 6. validated: one of those detections has passed a test recently */
      var fired = false;
      if (live.length) {
        var firstWhy = '';
        var va = combine(live.map(function (id) {
          var o = find(detOut, id);
          if (o.fired.state === 'yes') fired = true;
          if (o.tested.state === 'no' && !firstWhy) firstWhy = o.tested.reason;
          return { id: id, r: { state: o.tested.state, proof: o.tested.proof, feeds: o.tested.feeds, stale: false } };
        }));
        links.push(link('validated', va, va.state === 'no' ? firstWhy : va.state === 'unknown' ? 'testUnknown' : '', [], va.yes));
      } else links.push(link('validated', BLOCKED, '', [], []));
      /* the break and what kind of gap it is */
      var at = -1; for (var i = 0; i < links.length; i++) if (links[i].state !== 'yes') { at = i; break; }
      var kind = 'covered', b = at < 0 ? null : links[at];
      if (b) {
        if (b.link === 'exposed') kind = b.state === 'no' ? 'notExposed' : 'datasetGap';
        else if (b.state === 'unknown') kind = 'datasetGap';
        else if (b.state === 'disputed') kind = 'disputed';
        else kind = ['', 'silent', 'uncollected', 'unretained', 'unread', 'unproven'][at];
      }
      var rank = best ? best.rank : -1, score = kindWeight(kind) * ringWeight(rank);
      if (kind === 'unproven' && fired) score -= ringWeight(rank);
      var out = { id: s.id, technique: s.technique, techniqueName: typeof tech.name === 'string' ? tech.name : s.technique, asset: s.asset, route: s.route !== undefined ? s.route : '', from: arr(s.from), note: typeof s.note === 'string' ? s.note : '',
        needs: needs, links: links, depth: at < 0 ? LINKS.length : at, breakAt: b ? b.link : '', kind: kind, ring: best ? best.ring : '', rank: rank, score: score, fired: fired };
      ao.steps.push(s.id);
      if (ao.depth < 0 || out.depth < ao.depth) ao.depth = out.depth;
      if (kind !== 'covered' && kind !== 'notExposed') {
        var g = { id: 'gap:' + s.id, kind: kind, asset: s.asset, step: s.id, technique: s.technique, link: b.link, reason: b.reason, proof: b.proof, ring: out.ring, rank: rank, score: score, feeds: b.feeds, fired: fired, rolledUp: ao.kind === 'unknownInside' };
        if (kind === 'datasetGap') datasetGaps.push(g); else gaps.push(g);
      }
      return out;
    });
    function order(list) { return list.sort(function (x, y) { if (x.score !== y.score) return y.score - x.score; var kx = kindIndex(x.kind), ky = kindIndex(y.kind); if (kx !== ky) return kx - ky; return x.id < y.id ? -1 : x.id > y.id ? 1 : 0; }); }
    order(gaps); order(datasetGaps);
    assetOut.forEach(function (a) {
      var top = null; gaps.forEach(function (g) { if (g.asset === a.id && !top) top = g; });
      if (top) { a.kind = top.kind; a.score = top.score; } else if (!a.steps.length) a.kind = a.exposure.length ? '' : 'notExposed';
      else { var dg = false; datasetGaps.forEach(function (g) { if (g.asset === a.id) dg = true; }); a.kind = dg ? 'datasetGap' : a.exposure.length ? 'covered' : 'notExposed'; }
    });
    detOut.forEach(function (d) { sortStr(d.reading); sortStr(d.notReading); });

    /* ---- paths: how far an attacker gets before anything deployed would fire ---- */
    var pathOut = paths.map(function (p) {
      var list = p.steps.map(function (id) { var s = find(stepOut, id); return { id: id, kind: s.kind, depth: s.depth, asset: s.asset, technique: s.technique }; });
      var firstSeen = -1, dark = 0;
      list.forEach(function (s, i) { if (s.depth >= 5) { if (firstSeen < 0) firstSeen = i; } else dark++; });
      return { id: p.id, name: typeof p.name === 'string' ? p.name : p.id, description: typeof p.description === 'string' ? p.description : '', ref: typeof p.ref === 'string' ? p.ref : '', steps: list, firstSeen: firstSeen, dark: dark };
    });

    /* ---- feeds, counts ---- */
    var feedOut = feeds.map(function (f) {
      var n = 0, newest = ''; claims.forEach(function (c) { if (c.feed === f.id) { n++; if (c.observedAt > newest) newest = c.observedAt; } });
      var speaks = []; arr(f.speaksFor).forEach(function (s) { push(speaks, s.attribute); });
      return { id: f.id, name: typeof f.name === 'string' ? f.name : f.id, class: f.class, vantage: f.vantage, claims: n, newest: newest, speaksFor: speaks, stale: newest !== '' && asOf - stamp(newest) > staleDays * 86400 };
    });
    var counts = {}; KINDS.forEach(function (k) { counts[k[0]] = 0; });
    stepOut.forEach(function (s) { counts[s.kind]++; });
    gaps.forEach(function (g) { if (!g.step) counts[g.kind]++; });
    return { version: ENGINE_VERSION, contract: CONTRACT, ok: true, problems: [], asOf: meta.asOf, thresholds: { retentionDays: retentionDays, validationDays: validationDays, staleDays: staleDays },
      rings: rings, feeds: feedOut, assets: assetOut, routes: routeOut, steps: stepOut, detections: detOut, paths: pathOut, gaps: gaps, datasetGaps: datasetGaps, disagreements: disagreements,
      summary: { assets: assets.length, steps: steps.length, detections: detections.length, feeds: feeds.length, claims: claims.length, gaps: gaps.length, datasetGaps: datasetGaps.length, disagreements: disagreements.length, kinds: counts },
      components: components.map(function (c) { return { id: c.id, name: typeof c.name === 'string' ? c.name : c.id, source: typeof c.source === 'string' ? c.source : '' }; }) };
  }

  /* every claim and decision behind one subject, in a fixed order */
  function provenance(ds, subject) {
    var problems = validate(ds);
    if (problems.length) return { version: ENGINE_VERSION, contract: CONTRACT, ok: false, problems: problems };
    if (typeof subject !== 'string') return { version: ENGINE_VERSION, contract: CONTRACT, ok: true, subject: '', kind: '', claims: [], adjudications: [] };
    var kind = ''; [['assets', 'asset'], ['routes', 'route'], ['detections', 'detection']].forEach(function (k) { arr(ds[k[0]]).forEach(function (x) { if (x.id === subject) kind = k[1]; }); });
    var list = [];
    arr(ds.claims).forEach(function (c, i) {
      if (c.subject !== subject) return;
      var f = null; ds.feeds.forEach(function (x) { if (x.id === c.feed) f = x; });
      list.push({ index: i, attribute: c.attribute, value: c.value, feed: c.feed, feedName: typeof f.name === 'string' ? f.name : f.id, class: f.class, vantage: f.vantage, observedAt: c.observedAt, evidence: c.evidence === undefined ? null : c.evidence });
    });
    list.sort(function (x, y) { if (x.attribute !== y.attribute) return x.attribute < y.attribute ? -1 : 1; if (x.observedAt !== y.observedAt) return x.observedAt < y.observedAt ? -1 : 1; return x.index - y.index; });
    var dec = [];
    arr(ds.adjudications).forEach(function (a) { if (a.subject === subject) dec.push({ attribute: a.attribute, value: a.value, author: a.author, decidedAt: a.decidedAt, note: typeof a.note === 'string' ? a.note : '' }); });
    return { version: ENGINE_VERSION, contract: CONTRACT, ok: true, subject: subject, kind: kind, claims: list, adjudications: dec };
  }

  function run(request) {
    if (!isObj(request)) return { version: ENGINE_VERSION, contract: CONTRACT, error: 'unknown operation' };
    switch (request.op) {
      case 'none': return { version: ENGINE_VERSION, contract: CONTRACT };
      case 'validate': return { version: ENGINE_VERSION, contract: CONTRACT, problems: validate(request.dataset) };
      case 'analyze': return analyze(request.dataset);
      case 'provenance': return provenance(request.dataset, request.subject);
      default: return { version: ENGINE_VERSION, contract: CONTRACT, error: 'unknown operation' };
    }
  }
  return {
    name: 'JavaScript', version: ENGINE_VERSION, contract: CONTRACT, run: run,
    validate: function (ds) { return validate(ds); }, analyze: analyze, provenance: provenance,
    vocabulary: { links: LINKS, states: STATES, feedClasses: CLASSES, vantages: VANTAGES, rungs: RUNGS, assetAttributes: ASSET_ATTRS, componentAttributes: COMPONENT_ATTRS, speaksFor: SPEAKS,
      coreRings: CORE_RINGS.map(function (r) { return { id: r[0], name: r[1], axis: r[2], rank: r[3] }; }), kinds: KINDS.map(function (k) { return { kind: k[0], weight: k[1], finding: k[2] }; }), ringWeights: RING_WEIGHT, reasons: REASONS,
      proofs: ['claim', 'silence', 'decision'] }
  };
});
