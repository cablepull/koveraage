/*! koveraage words and exports. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* Everything a person or a language model reads comes from here, built from one analysis. No DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KoveraageText = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LINK = {
    exposed: ['Exposed', 'Can an attacker reach it?'], emitted: ['Emitted', 'Does the asset produce telemetry that would show this?'], collected: ['Collected', 'Does that telemetry arrive where detections run?'],
    retained: ['Retained', 'Is it kept long enough to look back?'], detected: ['Detected', 'Does a deployed detection read it?'], validated: ['Validated', 'Has that detection been shown to fire under test?']
  };
  var STATE = { yes: 'Yes', no: 'No, and a source shows it', unknown: 'No feed could tell us', disputed: 'Sources disagree', blocked: 'Not reached: an earlier link is broken' };
  var KIND = {
    unknownInside: ['Seen from outside, unknown inside', 'An outside view reaches this and no inside source has a record, an owner or telemetry for it.'],
    silent: ['Exposed and sending no telemetry', 'An attacker can reach this and nothing it produces would show the step.'],
    uncollected: ['Telemetry is produced and never arrives', 'The asset produces telemetry for this step and the place detections run does not receive it.'],
    unread: ['Telemetry arrives and no detection reads it', 'The telemetry is collected. No deployed detection for this technique reads what this asset sends.'],
    unretained: ['Telemetry is not kept long enough', 'The telemetry arrives and is kept for less time than the dataset asks for.'],
    unproven: ['A detection exists and has not been shown to fire', 'A deployed detection reads this. It has no passing test inside the validation window.'],
    missedOutside: ['Known inside and exposed; the outside view missed it', 'An inside source places this on a ring an outside feed speaks for, and that feed did not list it.'],
    disputed: ['Sources disagree', 'Two feeds give different answers about a link in this chain and nobody has decided between them.'],
    datasetGap: ['No feed could tell us', 'The chain stops at a link no feed in this dataset speaks for. This is a gap in the dataset, not a finding about the environment.'],
    notExposed: ['Not exposed', 'A feed that speaks for exposure here puts this on no ring.'],
    covered: ['Would be seen', 'Every link holds, through a detection that has passed a test.']
  };
  var REASON = {
    noComponents: 'the reference names no data component for this technique, and the step names none',
    noRing: 'no feed puts this asset on a ring', shortRetention: 'it is kept for fewer days than the dataset asks for', noRetention: 'a feed that speaks for retention lists none',
    readsMissing: 'a detection for this technique is in scope, and this asset does not send what it reads', outOfScope: 'a detection for this technique exists, and its scope leaves this asset out',
    noDetection: 'the detection catalogue has nothing for this technique', noCatalogue: 'no feed speaks for the detection catalogue', notDeployed: 'the detection is declared and not deployed',
    deploymentUnknown: 'no feed says whether the detection is deployed', neverTested: 'a feed that speaks for tests lists none for it', testFailed: 'its newest test failed', testStale: 'its newest passing test is older than the validation window',
    testUnknown: 'no feed speaks for detection tests'
  };
  var PROOF = { claim: 'a source says so', silence: 'a source that would know lists nothing', decision: 'a person decided between sources', '': '' };
  var RUNG = { declared: 'Declared', deployed: 'Deployed', fired: 'Has fired', tested: 'Shown to fire under test' };

  function list(a) { return a.length ? a.join(', ') : 'none'; }
  /* one sentence for one link of one step */
  function linkSentence(l) {
    var t = STATE[l.state];
    if (l.state === 'yes') t = 'Yes' + (l.feeds.length ? ', per ' + list(l.feeds) : '') + (l.components.length ? ' (' + list(l.components) + ')' : '') + (l.detections.length ? ' (' + list(l.detections) + ')' : '') + (l.proof === 'decision' ? '; a person decided between sources' : '');
    else if (l.state === 'no') t = 'No: ' + (l.reason ? REASON[l.reason] : PROOF[l.proof]) + (l.feeds.length ? '. Source: ' + list(l.feeds) + (l.proof === 'silence' ? ' (would know, lists nothing)' : '') : '');
    else if (l.state === 'unknown') t = 'No feed could tell us' + (l.reason ? ': ' + REASON[l.reason] : '') + '. This is a gap in the dataset.';
    else if (l.state === 'disputed') t = 'Sources disagree: ' + list(l.feeds);
    return t + (l.stale ? ' The newest claim behind this is older than the staleness limit.' : '');
  }
  function gapTitle(g, A) {
    var a = null, i; for (i = 0; i < A.assets.length; i++) if (A.assets[i].id === g.asset) a = A.assets[i];
    return KIND[g.kind][0] + ': ' + (a ? a.name : g.asset) + (g.technique ? ' / ' + g.technique : '');
  }
  function csvCell(v) { var t = String(v === undefined || v === null ? '' : v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
  /* every gap and every dataset gap, one row each, findings first */
  function gapsCsv(A, meta, engine) {
    var rows = [['record_type', 'rank', 'kind', 'title', 'asset', 'step', 'technique', 'broken_link', 'reason', 'proof', 'ring', 'ring_rank', 'score', 'sources', 'has_fired', 'rolled_up', 'dataset', 'as_of', 'engine']];
    function add(type, g, i) { rows.push([type, i + 1, g.kind, KIND[g.kind][0], g.asset, g.step, g.technique, g.link, g.reason ? REASON[g.reason] : '', PROOF[g.proof], g.ring, g.rank, g.score, g.feeds.join(' '), g.fired, g.rolledUp, meta.id, A.asOf, engine || '']); }
    A.gaps.forEach(function (g, i) { add('gap', g, i); }); A.datasetGaps.forEach(function (g, i) { add('dataset_gap', g, i); });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n') + '\n';
  }
  /* a plain-language brief a model or a person can read top to bottom */
  function brief(A, meta, engine) {
    var k = A.summary.kinds, out = [];
    out.push('# ' + (meta.title || meta.id) + ': would we see it?');
    out.push('');
    out.push('As of ' + A.asOf + '. Engine: ' + (engine || 'unknown') + '. ' + A.summary.assets + ' assets, ' + A.summary.steps + ' steps, ' + A.summary.detections + ' detections, ' + A.summary.feeds + ' feeds, ' + A.summary.claims + ' claims.');
    if (meta.disclaimer) out.push('', meta.disclaimer);
    out.push('', '## Counts', '');
    Object.keys(KIND).forEach(function (kind) { if (k[kind]) out.push('- ' + KIND[kind][0] + ': ' + k[kind]); });
    out.push('', '## Gaps, most serious first', '');
    A.gaps.forEach(function (g, i) { if (!g.rolledUp) out.push((i + 1) + '. ' + gapTitle(g, A) + '. Ring: ' + (g.ring || 'none') + '. Score ' + g.score + '. Breaks at ' + g.link + (g.reason ? ' (' + REASON[g.reason] + ')' : '') + '. Sources: ' + list(g.feeds) + (g.proof ? ' (' + PROOF[g.proof] + ')' : '') + '.'); });
    out.push('', '## What no feed could tell us', '', 'These are gaps in the dataset. They are not findings about the environment.', '');
    A.datasetGaps.forEach(function (g) { out.push('- ' + (g.step || g.asset) + ' stops at ' + g.link + (g.reason ? ': ' + REASON[g.reason] : '') + '.'); });
    out.push('', '## Paths', '');
    A.paths.forEach(function (p) { out.push('- ' + p.name + ': ' + p.steps.length + ' steps, ' + p.dark + ' with no deployed detection reading them' + (p.firstSeen < 0 ? '; no step would be detected' : '; first detection at step ' + (p.firstSeen + 1)) + '.'); });
    if (A.disagreements.length) { out.push('', '## Where sources disagree', ''); A.disagreements.forEach(function (d) { out.push('- ' + d.subject + ' ' + d.attribute + ': ' + d.values.map(function (v) { return v.feed + ' says ' + JSON.stringify(v.value) + ' at ' + v.observedAt; }).join('; ') + (d.resolved ? ' (decided by a person)' : ' (undecided)')); }); }
    return out.join('\n') + '\n';
  }
  /* who said what and when, for everything, with the analysis that came of it */
  function provenanceExport(A, ds, engine) {
    return { koveraage: A.contract, engine: engine || '', engineVersion: A.version, dataset: ds.meta.id, asOf: A.asOf, feeds: A.feeds, claims: ds.claims || [], adjudications: ds.adjudications || [], disagreements: A.disagreements,
      gaps: A.gaps, datasetGaps: A.datasetGaps };
  }
  /* declared absence of evidence, in the shape Tempora's `gaps` take. t0 and t1 are for the analyst: this library has no case window. */
  function temporaGaps(A) {
    var cause = { silent: 'not-collected', uncollected: 'not-collected', unretained: 'retention', unknownInside: 'not-collected' }, out = [];
    A.gaps.forEach(function (g) { if (cause[g.kind] && !g.rolledUp) out.push({ source: g.feeds.join(' ') || 'koveraage', entity: g.asset, t0: null, t1: null, reason: KIND[g.kind][1] + (g.technique ? ' Technique ' + g.technique + '.' : ''), cause: cause[g.kind], koveraage: g.id }); });
    return out;
  }
  return { LINK: LINK, STATE: STATE, KIND: KIND, REASON: REASON, PROOF: PROOF, RUNG: RUNG, linkSentence: linkSentence, gapTitle: gapTitle, gapsCsv: gapsCsv, brief: brief, provenanceExport: provenanceExport, temporaGaps: temporaGaps };
});
