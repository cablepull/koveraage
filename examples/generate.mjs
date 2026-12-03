// Generates the four example datasets. All four environments are contrived.
// Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
//   node examples/generate.mjs
// Asset, boundary and path ids are the ones Topoyaki's examples use. Route refs are edge ids from Whoamami's examples.
// Technique and data component names come from examples/reference.json, which tools/reference.py copies from the published files.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const REF = JSON.parse(readFileSync(new URL('reference.json', import.meta.url), 'utf8'));
const AS_OF = Date.UTC(2026, 11, 1, 12, 0, 0);
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const days = (n) => iso(AS_OF - Math.round(n * 86400) * 1000);
const DISCLAIMER = 'This environment is contrived. Any similarity to real companies is coincidental. Similarities to how real environments and intrusions behave are intended.';

function dataset(id, title, description, extra = {}) {
  const d = { koveraage: '1', meta: { id, title, description, asOf: iso(AS_OF), disclaimer: DISCLAIMER, retentionDays: 90, validationDays: 180, staleDays: 30,
    pivots: [{ family: 'topoyaki', on: 'asset', label: 'Open in Topoyaki', template: 'https://cablepull.github.io/topoyaki/app/#example=' + id + '&select={ref}' },
      { family: 'whoamami', on: 'route', label: 'Open in Whoamami', template: 'https://cablepull.github.io/whoamami/app/#example=' + id + '&select={ref}' }], ...extra },
    reference: { checkedAt: REF.checkedAt, sources: REF.sources.map((s) => ({ framework: s.framework, version: s.version })), notice: REF.notice },
    rings: [], boundaries: [], feeds: [], components: [], techniques: [], assets: [], routes: [], steps: [], paths: [], detections: [], claims: [], adjudications: [] };
  const age = {};
  const comp = (c) => { if (d.components.some((x) => x.id === c)) return; const r = REF.components[c]; if (!r) throw new Error('unknown component ' + c); d.components.push({ id: c, name: r.name, source: r.framework }); };
  const tech = (t, own) => {
    if (d.techniques.some((x) => x.id === t)) return; const r = REF.techniques[t]; if (!r) throw new Error('unknown technique ' + t);
    r.components.forEach(comp); d.techniques.push({ id: t, name: r.name, framework: r.framework, tactics: r.tactics, components: r.components.concat(own || []) });
  };
  const x = {
    d,
    ring(rid, name, axis, rank) { d.rings.push({ id: rid, name, axis, rank }); },
    boundary(bid, name, parent) { d.boundaries.push(parent ? { id: bid, name, parent } : { id: bid, name }); },
    feed(fid, name, cls, vantage, daysOld, speaksFor = []) { d.feeds.push({ id: fid, name, class: cls, vantage, speaksFor }); age[fid] = daysOld; },
    need(list) { list.forEach((c) => { if (!c.startsWith('x:')) comp(c); }); },
    own(cid, name) { d.components.push({ id: cid, name, source: 'dataset' }); },
    claim(subject, attribute, value, feed, daysAgo, locator) {
      const observedAt = days(daysAgo === undefined ? age[feed] : daysAgo);
      d.claims.push({ subject, attribute, value, feed, observedAt, evidence: { ref: feed + '://' + subject, locator: locator || attribute, collectedAt: observedAt } });
    },
    // an asset: who says it exists, who owns it, which rings which feeds put it on
    asset(aid, name, type, boundary, o = {}) {
      d.assets.push(boundary ? { id: aid, name, type, boundary, ref: o.ref || aid } : { id: aid, name, type });
      [].concat(o.exists || []).forEach((f) => x.claim(aid, 'exists', true, f));
      [].concat(o.gone || []).forEach((f) => x.claim(aid, 'exists', false, f));
      if (o.owner) x.claim(aid, 'owner', o.owner[0], o.owner[1]);
      (o.rings || []).forEach(([ring, feed]) => x.claim(aid, 'exposure', ring, feed));
    },
    // telemetry for one asset: emit says the asset produces it, collect that it arrives, keep how long it is kept
    tele(aid, comps, o) {
      comps.forEach((c) => {
        if (!c.startsWith('x:')) comp(c);
        if (o.emit) x.claim(aid, 'emits:' + c, o.on !== false, o.emit);
        if (o.collect) x.claim(aid, 'collects:' + c, o.arrives !== false, o.collect, o.collectAge);
        if (o.keep !== undefined) x.claim(aid, 'retains:' + c, o.keep, o.collect);
      });
    },
    route(rid, name, from, to, ring, ref, feed) { d.routes.push(ref ? { id: rid, name, from, to, ring, ref } : { id: rid, name, from, to, ring }); if (feed) x.claim(rid, 'exists', true, feed); },
    step(sid, technique, asset, note, o = {}) {
      tech(technique, o.ownComponents); (o.needs || []).forEach((c) => { if (!c.startsWith('x:')) comp(c); });
      const s = { id: sid, technique, asset, note }; if (o.route) s.route = o.route; if (o.from) s.from = o.from; if (o.needs) s.needs = o.needs; d.steps.push(s);
    },
    path(pid, name, description, n) { d.paths.push({ id: pid, name, description, ref: pid, steps: Array.from({ length: n }, (_, i) => pid + '.' + (i + 1)) }); },
    // a detection and its four rungs. Each rung: [value, feed, daysAgo]
    det(did, name, techniques, reads, scope, rungs) {
      techniques.forEach((t) => tech(t)); reads.forEach((c) => { if (!c.startsWith('x:')) comp(c); });
      d.detections.push(scope ? { id: did, name, techniques, reads, scope } : { id: did, name, techniques, reads });
      for (const k of ['declared', 'deployed', 'fired', 'tested']) { if (rungs[k] === undefined) continue; (Array.isArray(rungs[k][0]) ? rungs[k] : [rungs[k]]).forEach(([v, f, a]) => x.claim(did, k, v, f, a)); }
    },
    decide(subject, attribute, value, author, daysAgo, note) { d.adjudications.push({ subject, attribute, value, author, decidedAt: days(daysAgo), note }); }
  };
  return x;
}
const S = (attribute, scope, more = {}) => ({ attribute, scope, ...more });
const ALL = { all: true };

/* ------------------------------------------------------------------ Dashi Labs */
function dashi() {
  const x = dataset('dashi-labs', 'Dashi Labs: cloud-native SaaS', 'One cloud provider, three accounts and a cluster. The outside scan finds a preview environment nobody inside has a record of, and the invoice bucket has never logged a read.');
  x.ring('ci', 'From the build pipeline', 'supply', 1);
  [['internet', 'Internet'], ['org', 'Dashi Labs cloud organization'], ['prod', 'Account: production', 'org'], ['prod-vpc', 'Production network', 'prod'], ['cluster', 'Cluster: prod-east', 'prod-vpc'], ['ns-checkout', 'Namespace: checkout', 'cluster'],
    ['ns-catalog', 'Namespace: catalog', 'cluster'], ['prod-data', 'Production data', 'prod'], ['staging', 'Account: staging', 'org'], ['shared', 'Account: shared services', 'org'], ['workforce', 'Workforce identity']].forEach((b) => x.boundary(...b));
  const SENSOR = ['DC0032', 'DC0064', 'DC0039', 'DC0016'], CLOUD = ['DC0002', 'DC0013', 'DC0017', 'DC0025', 'DC0038', 'DC0075', 'DC0086', 'DC0023'], K8S = ['DC0037', 'DC0091', 'DC0077', 'DC0072'];
  x.need(SENSOR.concat(CLOUD, K8S));
  x.feed('easm', 'External attack surface scan', 'attackSurface', 'outside', 1, [S('exposure', { boundaries: ['prod', 'staging'] }, { rings: ['internet'] })]);
  x.feed('cloud-api', 'Cloud asset API', 'controlPlane', 'inside', 0.1, [S('exists', ALL), S('owner', { boundaries: ['org'] })]);
  x.feed('k8s-api', 'Kubernetes API', 'controlPlane', 'inside', 0.1, []);
  x.feed('container-sensor', 'Endpoint sensor inventory: containers', 'runtimeSensor', 'inside', 0.2, [S('emits', { boundaries: ['ns-checkout', 'ns-catalog'] }, { components: SENSOR })]);
  x.feed('node-sensor', 'Endpoint sensor inventory: hosts', 'runtimeSensor', 'inside', 0.2, [S('emits', { boundaries: ['prod-vpc', 'staging'] }, { components: SENSOR })]);
  x.feed('audit-config', 'Cloud audit trail settings', 'controlPlane', 'inside', 0.5, [S('emits', { boundaries: ['org'] }, { components: CLOUD })]);
  x.feed('k8s-audit', 'Cluster audit policy', 'controlPlane', 'inside', 0.5, [S('emits', { boundaries: ['cluster'] }, { components: K8S })]);
  x.feed('siem', 'SIEM source onboarding', 'eventStore', 'inside', 0.5, [S('collects', ALL), S('retains', ALL)]);
  x.feed('pipeline', 'Log pipeline routing table', 'eventStore', 'inside', 2, []);
  x.feed('rules', 'Detection catalogue', 'detectionCatalogue', 'inside', 1, [S('declared'), S('deployed'), S('fired')]);
  x.feed('purple', 'Detection test results', 'detectionTest', 'inside', 12, [S('tested')]);
  x.feed('access-graph', 'Access graph export', 'identityAndAccess', 'inside', 1, []);
  const tagged = (o) => ({ exists: 'cloud-api', owner: [o, 'cloud-api'] });
  x.asset('lb:edge', 'Public load balancer', 'loadBalancer', 'prod-vpc', { ...tagged('platform'), rings: [['internet', 'easm'], ['internet', 'cloud-api']] });
  x.asset('deploy:checkout-api', 'checkout-api', 'deployment', 'ns-checkout', { ...tagged('checkout'), rings: [['internet', 'easm'], ['internet', 'cloud-api']] });
  x.asset('pod:checkout-api-2', 'checkout-api-3ir', 'pod', 'ns-checkout', { ...tagged('checkout'), rings: [['foothold', 'k8s-api']] });
  x.asset('deploy:image-resizer', 'image-resizer', 'deployment', 'ns-catalog', { ...tagged('catalog'), rings: [['foothold', 'k8s-api']] });
  x.asset('node:pe-4', 'prod-east-node-4', 'node', 'cluster', { ...tagged('platform'), rings: [['internal', 'k8s-api']] });
  x.asset('bucket:invoices', 'Invoices', 'bucket', 'prod-data', tagged('finance'));
  x.asset('bucket:exports', 'Customer exports', 'bucket', 'prod-data', { ...tagged('finance'), rings: [['internet', 'easm'], ['internet', 'cloud-api']] });
  x.asset('bucket:tmp-export', 'tmp-export-2024', 'bucket', 'prod-data', { exists: 'cloud-api', rings: [['internet', 'easm']] });
  x.asset('ci:pipeline', 'Build and deploy pipeline', 'pipeline', 'shared', tagged('platform'));
  x.asset('key:ci-token', 'Pipeline deploy token', 'token', 'shared', { ...tagged('platform'), rings: [['internet', 'cloud-api']] });
  x.asset('role:ci-deploy', 'ci-deploy', 'role', 'shared', tagged('platform'));
  x.asset('role:breakglass', 'breakglass-admin', 'role', 'org', tagged('security'));
  x.asset('role:checkout-pods', 'checkout-workload', 'role', 'prod', tagged('checkout'));
  x.asset('vm:legacy-reporting', 'legacy-reporting-vm', 'vm', 'prod-vpc', { exists: 'cloud-api', rings: [['internet', 'cloud-api']] });
  x.asset('ext:preview-env', 'preview.dashilabs.example', 'host', '', { rings: [['internet', 'easm']] });
  x.route('r:contrib-logs', 'Outside contributors read build logs', 'Outside contributors', 'ci:pipeline', 'external', '', 'access-graph');
  x.route('r:token-deploy', 'The deploy token signs in as ci-deploy', 'key:ci-token', 'role:ci-deploy', 'external', 't:token-deploy', 'access-graph');
  x.route('r:deploy-breakglass', 'ci-deploy can assume break-glass', 'role:ci-deploy', 'role:breakglass', 'privileged', 'a:deploy-breakglass', 'access-graph');
  x.route('r:breakglass-invoices', 'Break-glass reads invoices', 'role:breakglass', 'bucket:invoices', 'privileged', 'g:breakglass-invoices', 'access-graph');
  x.route('r:anon-exports', 'Anyone can read the exports bucket', 'anon:internet', 'bucket:exports', 'anonymous', 'g:anon-exports', 'access-graph');
  x.route('r:deploy-workload', 'The pipeline deploys checkout-api', 'role:ci-deploy', 'deploy:checkout-api', 'ci', 'g:deploy-workload', 'access-graph');
  x.route('r:pods-role', 'Workload role credentials on the node', 'node:pe-4', 'role:checkout-pods', 'privileged', 'r:workload-role', 'access-graph');
  // telemetry
  x.tele('key:ci-token', ['DC0002'], { emit: 'audit-config', collect: 'siem', keep: 365 });
  x.tele('role:ci-deploy', ['DC0075'], { emit: 'audit-config', collect: 'siem', keep: 365 });
  x.tele('role:breakglass', ['DC0002', 'DC0013'], { emit: 'audit-config', collect: 'siem', keep: 365 });
  x.tele('bucket:invoices', ['DC0017', 'DC0025'], { emit: 'audit-config', on: false });
  x.tele('bucket:exports', ['DC0023'], { emit: 'audit-config' }); x.tele('bucket:exports', ['DC0023'], { collect: 'siem', arrives: false });
  x.tele('bucket:tmp-export', ['DC0025'], { emit: 'audit-config', on: false });
  x.tele('deploy:checkout-api', ['DC0032', 'DC0064'], { emit: 'container-sensor', collect: 'siem', keep: 180 });
  x.tele('deploy:checkout-api', ['DC0037'], { emit: 'k8s-audit', collect: 'siem', keep: 180 });
  x.tele('pod:checkout-api-2', ['DC0032', 'DC0064'], { emit: 'container-sensor', collect: 'siem', keep: 14 });
  x.tele('deploy:image-resizer', ['DC0032'], { emit: 'container-sensor', on: false });
  x.tele('deploy:image-resizer', ['DC0077'], { emit: 'k8s-audit', collect: 'siem' }); x.claim('deploy:image-resizer', 'collects:DC0077', false, 'pipeline', 2, 'route: cluster-audit to archive only');
  x.tele('role:checkout-pods', ['DC0002'], { emit: 'audit-config', collect: 'siem', keep: 365 });
  x.tele('lb:edge', ['DC0038'], { emit: 'audit-config', collect: 'siem', keep: 90 });
  // detections
  x.det('det:token-new-ip', 'Cloud credential used from a new network', ['T1078.004'], ['DC0002'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [false, 'rules'], tested: ['pass', 'purple', 300] });
  x.det('det:breakglass', 'Break-glass role assumed', ['T1548.005'], ['DC0002', 'DC0013'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [true, 'rules'], tested: ['pass', 'purple', 20] });
  x.det('det:web-child', 'Web workload starts an interpreter', ['T1190'], ['DC0032'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [true, 'rules'], tested: ['pass', 'purple', 12] });
  x.det('det:k8s-enum', 'Workload identity lists cluster resources', ['T1613'], ['DC0037', 'DC0091'], null, { declared: [true, 'rules'], deployed: [[false, 'rules'], [true, 'siem', 40]] });
  x.decide('det:k8s-enum', 'deployed', false, 'Aiko N.', 3, 'The SIEM export is forty days old. The rule was disabled for noise on 2026-11-04 and never re-enabled.');
  x.det('det:workload-cred', 'Workload credentials used off the node', ['T1528'], ['DC0002'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [false, 'rules'], tested: ['fail', 'purple', 12] });
  x.det('det:priv-pod', 'Privileged pod created', ['T1610'], ['DC0077'], { boundaries: ['cluster'] }, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [false, 'rules'] });
  x.det('det:bucket-bulk-read', 'Bulk read from a storage bucket', ['T1530'], ['DC0025'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [false, 'rules'] });
  // steps: the two paths Topoyaki's example draws, and three steps of their own
  x.step('f:token.1', 'T1552.001', 'ci:pipeline', 'Deploy token printed into a build log that outside contributors can read.', { route: 'r:contrib-logs' });
  x.step('f:token.2', 'T1078.004', 'key:ci-token', 'Token used from an address never seen before.', { from: ['f:token.1'] });
  x.step('f:token.3', 'T1580', 'role:ci-deploy', 'Lists accounts, roles and storage.', { from: ['f:token.2'], route: 'r:token-deploy' });
  x.step('f:token.4', 'T1548.005', 'role:breakglass', 'Assumes the break-glass role.', { from: ['f:token.3'], route: 'r:deploy-breakglass' });
  x.step('f:token.5', 'T1619', 'bucket:invoices', 'Enumerates objects in the invoice bucket.', { from: ['f:token.4'], route: 'r:breakglass-invoices' });
  x.step('f:token.6', 'T1530', 'bucket:invoices', 'Reads eleven months of invoices.', { from: ['f:token.5'], route: 'r:breakglass-invoices', needs: ['DC0025'] });
  x.step('f:token.7', 'T1537', 'bucket:exports', 'Copies them through the exports bucket, which had been made public.', { from: ['f:token.6'], route: 'r:anon-exports', needs: ['DC0023'] });
  x.path('f:token', 'Leaked pipeline token to invoice theft', 'A long-lived deploy token is read out of a build log and used from outside. The path never touches a workload.', 7);
  x.step('f:pod.1', 'T1190', 'deploy:checkout-api', 'Deserialization flaw in the checkout API.');
  x.step('f:pod.2', 'T1552.007', 'pod:checkout-api-2', 'Reads the mounted service account token.', { from: ['f:pod.1'] });
  x.step('f:pod.3', 'T1613', 'deploy:checkout-api', 'Lists pods, secrets and nodes.', { from: ['f:pod.2'] });
  x.step('f:pod.4', 'T1610', 'deploy:image-resizer', 'Starts a privileged pod beside the image resizer.', { from: ['f:pod.3'] });
  x.step('f:pod.5', 'T1611', 'node:pe-4', 'Escapes to the node.', { from: ['f:pod.4'], needs: ['DC0032', 'DC0039'] });
  x.step('f:pod.6', 'T1528', 'role:checkout-pods', 'Takes the workload role credentials from the node.', { from: ['f:pod.5'], route: 'r:pods-role' });
  x.path('f:pod', 'Public application to node', 'A flaw in a public application, then the cluster, then the node under it.', 6);
  x.step('s:preview.1', 'T1190', 'ext:preview-env', 'A preview environment answers on the internet. Nobody inside has a record of it.');
  x.step('s:legacy.1', 'T1190', 'vm:legacy-reporting', 'A reporting server with a public address the outside scan never listed.', { needs: ['DC0032', 'DC0064'] });
  x.step('s:tmp.1', 'T1530', 'bucket:tmp-export', 'A forgotten export bucket, public and unowned.', { needs: ['DC0025'] });
  return x.d;
}

/* ------------------------------------------------------------------ Miso Mutual */
const NET_M = () => ['DC0078', 'DC0082', 'DC0085'];
function miso() {
  const x = dataset('miso-mutual', 'Miso Mutual: hybrid enterprise', 'A regional insurer with a datacenter, an office network and a cloud tenant. A rule for beaconing exists, and the workstation that would beacon does not send the traffic that rule reads.');
  x.ring('mail', 'Reachable by email', 'content', 0);
  [['internet', 'Internet'], ['dmz', 'Perimeter network'], ['office', 'Office network'], ['wks', 'Workstations', 'office'], ['vdi', 'Virtual desktops', 'office'], ['dc', 'Datacenter'], ['tier0', 'Identity tier', 'dc'], ['apps', 'Application servers', 'dc'],
    ['backup', 'Backup network'], ['tenant', 'Cloud tenant'], ['people', 'Directory']].forEach((b) => x.boundary(...b));
  const EDR = ['DC0032', 'DC0035', 'DC0039', 'DC0061', 'DC0064', 'DC0013', 'DC0063', 'DC0023'], NDR = ['DC0078', 'DC0082', 'DC0085'], DIR = ['DC0067', 'DC0084', 'DC0088', 'DC0071', 'DC0068'];
  x.need(EDR.concat(NET_M(), DIR));
  x.feed('easm', 'External attack surface scan', 'attackSurface', 'outside', 2, [S('exposure', { boundaries: ['dmz', 'tenant'] }, { rings: ['internet'] })]);
  x.feed('partner-scan', 'Scan from the claims-partner connection', 'attackSurface', 'outside', 20, [S('exposure', { boundaries: ['dc', 'dmz'] }, { rings: ['partner'] })]);
  x.feed('cmdb', 'Configuration database', 'declaredRecord', 'inside', 6, [S('exists', ALL), S('owner', ALL)]);
  x.feed('fw', 'Firewall rule export', 'declaredRecord', 'inside', 3, [S('exposure', { boundaries: ['office'] })]);
  x.feed('edr', 'Endpoint sensor console', 'runtimeSensor', 'inside', 0.2, [S('emits', { boundaries: ['office', 'dc', 'dmz'] }, { components: EDR })]);
  x.feed('ndr', 'Network sensor placement', 'runtimeSensor', 'inside', 5, [S('emits', { boundaries: ['dc', 'dmz'] }, { components: NDR })]);
  x.feed('dir', 'Directory audit policy', 'controlPlane', 'inside', 1, [S('emits', { boundaries: ['tier0', 'people'] }, { components: DIR })]);
  x.feed('logcfg', 'Log source configuration', 'controlPlane', 'inside', 1, [S('emits', ALL, { components: ['DC0038'] })]);
  x.feed('siem', 'SIEM source onboarding', 'eventStore', 'inside', 0.5, [S('collects', ALL), S('retains', ALL)]);
  x.feed('rules', 'Detection catalogue', 'detectionCatalogue', 'inside', 1, [S('declared'), S('deployed'), S('fired')]);
  x.feed('bas', 'Breach and attack simulation results', 'detectionTest', 'inside', 14, [S('tested')]);
  x.feed('access-graph', 'Access graph export', 'identityAndAccess', 'inside', 1, []);
  const rec = (o) => ({ exists: 'cmdb', owner: [o, 'cmdb'] });
  x.asset('srv:mailgw', 'Mail gateway', 'server', 'dmz', { ...rec('messaging'), rings: [['internet', 'easm'], ['internet', 'fw']] });
  x.asset('wks:04', 'MM-WKS-104', 'workstation', 'wks', { ...rec('claims'), rings: [['mail', 'fw']] });
  x.asset('srv:dc1', 'Domain controller 1', 'server', 'tier0', { ...rec('identity'), rings: [['foothold', 'fw']] });
  x.asset('srv:dc2', 'Domain controller 2', 'server', 'tier0', { ...rec('identity'), rings: [['foothold', 'fw']] });
  x.asset('svc:sql', 'svc-claims-sql', 'serviceAccount', 'people', { ...rec('claims'), rings: [['workforce', 'access-graph']] });
  x.asset('srv:files', 'File server', 'server', 'apps', { ...rec('infrastructure'), rings: [['foothold', 'fw'], ['partner', 'partner-scan'], ['partner', 'fw']] });
  x.asset('srv:jump', 'Admin jump host', 'server', 'tier0', { ...rec('identity'), rings: [['internal', 'fw']] });
  x.asset('srv:backup', 'Backup server', 'server', 'backup', { ...rec('infrastructure'), rings: [['internal', 'fw']] });
  x.asset('srv:vpn', 'Remote access gateway', 'server', 'dmz', { ...rec('network'), rings: [['internet', 'easm'], ['internet', 'fw']] });
  x.asset('dev:nas', 'Unlabelled storage appliance', 'device', 'dc', { rings: [['partner', 'partner-scan']] });
  x.asset('srv:old-claims', 'Claims application (2019)', 'server', 'dmz', { gone: 'cmdb', rings: [['internet', 'easm']] });
  x.asset('vm:tenant-web', 'Customer portal', 'vm', 'tenant', { ...rec('digital'), rings: [['internet', 'fw']] });
  x.asset('srv:fax', 'Fax gateway', 'server', 'dmz', { exists: 'cmdb', rings: [['partner', 'fw'], ['partner', 'partner-scan']] });
  x.asset('srv:print', 'Print server', 'server', 'office', rec('infrastructure'));
  x.claim('srv:fax', 'owner', 'facilities', 'cmdb'); x.claim('srv:fax', 'owner', 'claims operations', 'fw', 3, 'rule comment');
  x.route('r:sql-da', 'The SQL service account is a domain administrator', 'svc:sql', 'srv:dc1', 'privileged', 'm:sql-da', 'access-graph');
  x.route('r:localadmin-files', 'One local administrator password on every server', 'cred:local-admin', 'srv:files', 'workforce', 'g:localadmin-share', 'access-graph');
  x.tele('srv:mailgw', ['DC0038'], { emit: 'logcfg', collect: 'siem', keep: 365 });
  x.tele('wks:04', ['DC0032', 'DC0064', 'DC0039'], { emit: 'edr', collect: 'siem', keep: 180 });
  x.tele('srv:dc2', ['DC0064', 'DC0032'], { emit: 'edr', collect: 'siem', keep: 180 });
  x.tele('svc:sql', ['DC0084', 'DC0067'], { emit: 'dir', collect: 'siem', keep: 30 });
  x.tele('srv:files', ['DC0032', 'DC0035', 'DC0039', 'DC0061'], { emit: 'edr', collect: 'siem', keep: 180 });
  x.tele('srv:files', ['DC0078', 'DC0082'], { emit: 'ndr', collect: 'siem', keep: 120 });
  x.tele('srv:jump', ['DC0082'], { emit: 'ndr', collect: 'siem', keep: 120 });
  x.tele('srv:dc1', ['DC0071'], { emit: 'dir', collect: 'siem', keep: 365 });
  x.tele('srv:vpn', ['DC0038'], { emit: 'logcfg' }); x.claim('srv:vpn', 'collects:DC0038', false, 'siem', 0.5, 'source configured; last event 41 days ago');
  x.tele('srv:vpn', ['DC0082', 'DC0078'], { emit: 'ndr', collect: 'siem', keep: 120 });
  x.tele('vm:tenant-web', ['DC0038'], { emit: 'logcfg', collect: 'siem', keep: 365 });
  const R = (deployed, fired, tested) => ({ declared: [true, 'rules'], ...(deployed === undefined ? {} : { deployed: Array.isArray(deployed) ? deployed : [deployed, 'rules'] }), ...(fired === undefined ? {} : { fired: [fired, 'rules'] }), ...(tested ? { tested } : {}) });
  x.det('det:mal-attach', 'Attachment with a known-bad pattern passes the gateway', ['T1566.001'], ['DC0038'], null, R(true, true, ['pass', 'bas', 14]));
  x.det('det:office-child', 'Office application starts a script host', ['T1204.002'], ['DC0032'], null, R(true, true));
  x.det('det:script-host', 'Script host downloads and runs', ['T1059'], ['DC0032', 'DC0064'], null, R(true, true, ['pass', 'bas', 14]));
  x.det('det:beacon', 'Regular outbound requests to a new domain', ['T1071.001'], ['DC0078', 'DC0085'], null, R(true, false, ['pass', 'bas', 14]));
  x.det('det:smb-admin', 'Admin share opened by a service account', ['T1021.002'], ['DC0082'], null, R(true, true, ['pass', 'bas', 14]));
  x.det('det:lsass', 'Authentication process memory read', ['T1003.001'], ['DC0035'], null, R(true, false, ['fail', 'bas', 14]));
  x.det('det:rdp-lateral', 'Remote desktop between servers', ['T1021.001'], ['DC0082'], { boundaries: ['apps'] }, R(true, false, ['pass', 'bas', 14]));
  x.det('det:dcsync', 'Replication requested by a host that is not a domain controller', ['T1003.006'], ['DC0071'], null, R(true, false, ['pass', 'bas', 14]));
  x.det('det:mass-encrypt', 'Many files rewritten in a short time', ['T1486'], ['DC0061'], null, R([[true, 'rules'], [false, 'siem']], false));
  x.det('det:svc-sweep', 'One host touches many services', ['T1046'], ['DC0078', 'DC0082'], null, R(true, false));
  x.det('det:exfil-volume', 'Unusual volume leaving through remote access', ['T1041'], ['DC0078'], null, R(false));
  const N = ['Invoice-themed attachment passes the gateway.', 'Opened on a claims workstation.', 'Script host starts a loader.', 'Regular outbound web requests to a new domain.', 'Directory queries for privileged groups and service accounts.',
    'Service ticket requested for the SQL service account; password cracked offline.', 'Admin share on the file server, using the service account.', 'Memory of the authentication process read.', 'Remote desktop from the file server to the jump host.',
    'Replication requested from a host that is not a domain controller.', 'Backup catalog and snapshots deleted.', 'File shares encrypted.'];
  [['T1566.001', 'srv:mailgw'], ['T1204.002', 'wks:04'], ['T1059', 'wks:04'], ['T1071.001', 'wks:04'], ['T1087.002', 'srv:dc2'], ['T1558.003', 'svc:sql'], ['T1021.002', 'srv:files'], ['T1003.001', 'srv:files'], ['T1021.001', 'srv:jump'],
    ['T1003.006', 'srv:dc1', { route: 'r:sql-da' }], ['T1490', 'srv:backup'], ['T1486', 'srv:files']].forEach(([t, a, o], i) => x.step('f:ransom.' + (i + 1), t, a, N[i], { ...(o || {}), ...(i ? { from: ['f:ransom.' + i] } : {}) }));
  x.path('f:ransom', 'Attachment to encrypted file shares', 'One opened attachment, a service account with a four-year-old password, and a backup server no sensor inventory covers.', 12);
  const V = ['Session on the remote access gateway from an unfamiliar network.', 'Name and address lookups across the datacenter.', 'Service sweep finds file sharing open from the perimeter.', 'Share access from the gateway.', 'Archive leaves through the gateway session.'];
  [['T1133', 'srv:vpn', { needs: ['DC0038', 'DC0002', 'DC0088'] }], ['T1018', 'srv:vpn'], ['T1046', 'srv:files'], ['T1021.002', 'srv:files', { route: 'r:localadmin-files' }], ['T1041', 'srv:vpn']]
    .forEach(([t, a, o], i) => x.step('f:vpn.' + (i + 1), t, a, V[i], { ...(o || {}), ...(i ? { from: ['f:vpn.' + i] } : {}) }));
  x.path('f:vpn', 'Remote access gateway to file server', 'A gateway whose own log stopped arriving, and a sweep nobody has tested a rule against.', 5);
  x.step('s:nas.1', 'T1021.002', 'dev:nas', 'A storage appliance the partner connection can reach. The configuration database has no record of it.', { needs: ['DC0082'] });
  x.step('s:old-claims.1', 'T1190', 'srv:old-claims', 'The database says this server was decommissioned. The internet still reaches it.', { needs: ['DC0038', 'DC0032'] });
  x.step('s:portal.1', 'T1190', 'vm:tenant-web', 'The customer portal. The firewall export says it is public; the outside scan never listed it.', { needs: ['DC0038'] });
  x.step('s:print.1', 'T1021.002', 'srv:print', 'The print server. The firewall export covers the office network and puts it on no ring.', { needs: ['DC0082'] });
  x.step('s:fax.1', 'T1133', 'srv:fax', 'A fax gateway on the partner connection, with two owners on record.', { needs: ['DC0038', 'DC0082'] });
  return x.d;
}

/* ------------------------------------------------------------------ Tamago Water */
function tamago() {
  const x = dataset('tamago-water', 'Tamago Water: treatment plant', 'A municipal water treatment plant. A modem in a dosing cabinet answers from the mobile network, and no feed in the plant can say whether any detection has ever been tested.');
  x.ring('partner', 'Controller vendor support link', 'network', 1);
  [['vendor', 'Vendor support'], ['it', 'Level 4: business network'], ['otdmz', 'Level 3.5: plant perimeter'], ['ops', 'Level 3: operations'], ['control', 'Level 2: supervisory control'], ['field', 'Level 1: controllers'],
    ['intake', 'Intake and pumping', 'field'], ['dosing', 'Chemical dosing', 'field'], ['filtration', 'Filtration', 'field'], ['sis', 'Safety system', 'field']].forEach((b) => x.boundary(...b));
  const NET = ['DC0078', 'DC0082', 'DC0085'], PROC = ['DC0107', 'DC0108', 'DC0109'], PLANT = ['otdmz', 'ops', 'control', 'field'];
  x.need(NET.concat(PROC, ['DC0067', 'DC0088', 'DC0038']));
  x.feed('vendor-audit', 'Vendor connection review', 'attackSurface', 'outside', 25, [S('exposure', { boundaries: ['otdmz', 'ops', 'control', 'field'] }, { rings: ['partner'] })]);
  x.feed('cell-scan', 'Mobile network exposure search', 'attackSurface', 'outside', 4, [S('exposure', ALL, { rings: ['internet'] })]);
  x.feed('register', 'Asset register', 'declaredRecord', 'inside', 150, [S('exists', ALL), S('owner', ALL)]);
  x.feed('fw-config', 'Plant firewall configuration', 'controlPlane', 'inside', 10, []);
  x.feed('ot-monitor', 'Passive monitor: mirrored ports', 'runtimeSensor', 'inside', 2, [S('emits', { boundaries: PLANT }, { components: NET })]);
  x.feed('historian', 'Historian tag and alarm configuration', 'controlPlane', 'inside', 8, [S('emits', { boundaries: ['control', 'field'] }, { components: PROC })]);
  x.feed('remote-gw', 'Remote access gateway logging', 'identityAndAccess', 'inside', 2, [S('emits', { assets: ['gw:remote', 'acct:vendor'] }, { components: ['DC0067', 'DC0088', 'DC0038'] })]);
  x.feed('soc', 'Managed SOC source list', 'eventStore', 'inside', 9, [S('collects', ALL), S('retains', ALL)]);
  x.feed('rules', 'Managed SOC rule list', 'detectionCatalogue', 'inside', 9, [S('declared'), S('deployed'), S('fired')]);
  x.feed('access-graph', 'Access graph export', 'identityAndAccess', 'inside', 1, []);
  const reg = (o) => ({ exists: 'register', owner: [o, 'register'] });
  x.asset('gw:remote', 'Remote access gateway', 'gateway', 'otdmz', { ...reg('operations'), rings: [['partner', 'vendor-audit'], ['partner', 'fw-config']] });
  x.asset('acct:vendor', 'Shared vendor account', 'serviceAccount', 'otdmz', { ...reg('operations'), rings: [['partner', 'vendor-audit']] });
  x.asset('srv:scada', 'SCADA server', 'server', 'ops', { ...reg('operations'), rings: [['foothold', 'fw-config']] });
  x.asset('wks:eng', 'Engineering workstation', 'workstation', 'control', { ...reg('engineering'), rings: [['partner', 'vendor-audit'], ['partner', 'fw-config']] });
  x.asset('plc:dosing-1', 'Chlorine dosing controller 1', 'plc', 'dosing', { ...reg('engineering'), rings: [['internal', 'fw-config']] });
  x.asset('plc:dosing-2', 'Chlorine dosing controller 2', 'plc', 'dosing', { ...reg('engineering'), rings: [['internal', 'fw-config']] });
  x.asset('hmi:2', 'Operator station 2', 'hmi', 'control', { ...reg('operations'), rings: [['internal', 'fw-config']] });
  x.asset('io:dosing-1-1', 'Chlorine dosing dosing-pump 1.1', 'device', 'dosing', { ...reg('engineering'), rings: [['isolated', 'fw-config']] });
  x.asset('dev:modem', 'Cellular modem', 'device', 'dosing', { rings: [['internet', 'cell-scan']] });
  x.asset('plc:old-filter', 'Filter bed controller 4 (retired)', 'plc', 'filtration', { gone: 'register', rings: [['partner', 'vendor-audit']] });
  x.asset('plc:sis', 'Safety controller', 'plc', 'sis', { ...reg('engineering'), rings: [['isolated', 'fw-config']] });
  x.asset('srv:patch', 'Patch relay', 'server', 'otdmz', { ...reg('operations'), rings: [['partner', 'fw-config']] });
  x.route('r:vendor-eng', 'The vendor account signs in to the engineering workstation', 'acct:vendor', 'wks:eng', 'external', 'g:vendor-eng', 'access-graph');
  x.route('r:eng-sis', 'The engineering station can write to the safety controller', 'wks:eng', 'plc:sis', 'privileged', 'g:eng-sis', 'access-graph');
  x.tele('gw:remote', ['DC0067', 'DC0038'], { emit: 'remote-gw', collect: 'soc', keep: 400 });
  x.tele('acct:vendor', ['DC0067'], { emit: 'remote-gw', collect: 'soc', keep: 400 });
  x.tele('srv:scada', ['DC0078', 'DC0085'], { emit: 'ot-monitor' }); x.tele('srv:scada', ['DC0078', 'DC0085'], { collect: 'soc', arrives: false });
  x.tele('wks:eng', ['DC0078', 'DC0082'], { emit: 'ot-monitor', on: false });
  x.tele('plc:dosing-1', ['DC0085'], { emit: 'ot-monitor', on: false });
  x.tele('plc:dosing-1', ['DC0108'], { emit: 'historian' }); x.tele('plc:dosing-1', ['DC0108'], { collect: 'soc', arrives: false });
  x.tele('plc:dosing-1', ['DC0107'], { emit: 'historian', collect: 'soc', keep: 30 });
  x.tele('plc:dosing-2', ['DC0078', 'DC0085'], { emit: 'ot-monitor', on: false });
  x.tele('plc:dosing-2', ['DC0108'], { emit: 'historian', collect: 'soc', keep: 400 });
  x.tele('hmi:2', ['DC0078', 'DC0085'], { emit: 'ot-monitor', on: false });
  x.tele('plc:sis', ['DC0085'], { emit: 'ot-monitor' }); x.tele('plc:sis', ['DC0085'], { collect: 'soc', arrives: false });
  x.tele('srv:patch', ['DC0078'], { emit: 'ot-monitor', collect: 'soc', keep: 400 });
  x.det('det:vendor-new-net', 'Vendor session from a network not seen before', ['T0822'], ['DC0067'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [false, 'rules'] });
  x.det('det:plc-restart', 'Controller restarted outside a maintenance window', ['T0816'], ['DC0108'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [true, 'rules'] });
  x.det('det:program-download', 'Program downloaded to a controller', ['T0843'], ['DC0085', 'DC0108'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [false, 'rules'] });
  x.step('f:dosing.1', 'T0822', 'gw:remote', 'Session on the remote access gateway from a network the vendor has never used.');
  x.step('f:dosing.2', 'T0859', 'acct:vendor', 'The shared vendor account.', { from: ['f:dosing.1'], needs: ['DC0067', 'DC0088'] });
  x.step('f:dosing.3', 'T0846', 'srv:scada', 'Sweep of the operations network.', { from: ['f:dosing.2'], needs: NET });
  x.step('f:dosing.4', 'T0886', 'wks:eng', 'Remote desktop to the engineering workstation.', { from: ['f:dosing.3'], route: 'r:vendor-eng' });
  x.step('f:dosing.5', 'T0843', 'plc:dosing-1', 'New program downloaded to dosing controller 1.', { from: ['f:dosing.4'], needs: ['DC0085', 'DC0108'] });
  x.step('f:dosing.6', 'T0836', 'plc:dosing-1', 'Dosing setpoint limits widened.', { from: ['f:dosing.5'], needs: ['DC0085', 'DC0107'] });
  x.step('f:dosing.7', 'T0878', 'hmi:2', 'High-chlorine alarm suppressed at operator station 2.', { from: ['f:dosing.6'] });
  x.step('f:dosing.8', 'T0831', 'io:dosing-1-1', 'Dosing pump driven above its normal range until the safety controller trips it.', { from: ['f:dosing.7'] });
  x.path('f:dosing', 'Vendor session to chlorine dosing', 'A shared vendor account reaches a controller through a workstation whose switch port is not mirrored.', 8);
  x.step('f:modem.1', 'T0822', 'dev:modem', 'Management page of a cellular modem answers from the mobile network.');
  x.step('f:modem.2', 'T0888', 'plc:dosing-2', 'Controller identity and firmware read.', { from: ['f:modem.1'], needs: ['DC0078', 'DC0085'] });
  x.step('f:modem.3', 'T0869', 'dev:modem', 'Periodic outbound web requests from the cabinet.', { from: ['f:modem.2'] });
  x.step('f:modem.4', 'T0816', 'plc:dosing-2', 'Controller restarted during the night shift.', { from: ['f:modem.3'], needs: ['DC0085', 'DC0108'] });
  x.path('f:modem', 'The modem in the dosing cabinet', 'A device nobody registered, on a network nobody monitors.', 4);
  x.step('s:old-filter.1', 'T0843', 'plc:old-filter', 'A controller the register calls retired still answers on the vendor link.', { needs: ['DC0085', 'DC0108'] });
  x.step('s:sis.1', 'T0843', 'plc:sis', 'The safety controller, reached along an access route from the engineering station.', { route: 'r:eng-sis', needs: ['DC0085'] });
  x.step('s:patch.1', 'T0866', 'srv:patch', 'The patch relay. The firewall lets the vendor link reach it; the vendor review never listed it.', { needs: NET });
  return x.d;
}

/* ------------------------------------------------------------------ Umami Assist */
function umami() {
  const x = dataset('umami-assist', 'Umami Assist: AI agent platform', 'A customer-support agent with tools. Exposure here is content the agent reads and tools it can be steered into, so the rings are not network rings. An outside probe finds a tool the registry never listed.');
  x.ring('web-content', 'Public web pages the agent reads', 'content', 0); x.ring('customer-mail', 'Inbound customer mail', 'content', 1);
  [['untrusted', 'Untrusted content'], ['provider', 'Model provider'], ['platform', 'Agent platform'], ['runtime', 'Agent runtime', 'platform'], ['tools', 'Tool servers', 'platform'], ['sandbox', 'Code sandboxes', 'platform'],
    ['data', 'Platform data', 'platform'], ['tenant', 'Customer systems'], ['staff', 'Staff identity']].forEach((b) => x.boundary(...b));
  [['x:prompt-log', 'Model request and response log'], ['x:tool-trace', 'Agent tool-call trace'], ['x:retrieval-log', 'Retrieval log'], ['x:index-write', 'Index write log'], ['x:memory-write', 'Memory write log'], ['x:secret-access', 'Secret access log']].forEach((c) => x.own(...c));
  x.feed('agent-probe', 'Outside-in agent probe', 'attackSurface', 'outside', 3, [S('exposure', { boundaries: ['tools', 'runtime'] }, { rings: ['anonymous'] })]);
  x.feed('registry', 'Tool registry', 'declaredRecord', 'inside', 5, [S('exists', ALL), S('owner', ALL)]);
  x.feed('gateway', 'Model gateway logging settings', 'controlPlane', 'inside', 1, [S('emits', { boundaries: ['platform'] }, { components: ['x:prompt-log'] })]);
  x.feed('traces', 'Tracing configuration', 'runtimeSensor', 'inside', 1, [S('emits', { boundaries: ['runtime', 'tools'] }, { components: ['x:tool-trace', 'x:retrieval-log', 'x:memory-write'] })]);
  x.feed('cloud-api', 'Cloud control plane', 'controlPlane', 'inside', 1, [S('emits', { boundaries: ['data'] }, { components: ['x:index-write', 'x:secret-access'] })]);
  x.feed('obs', 'Observability platform sources', 'eventStore', 'inside', 1, [S('collects', ALL), S('retains', ALL)]);
  x.feed('rules', 'Detection catalogue', 'detectionCatalogue', 'inside', 1, [S('declared'), S('deployed'), S('fired')]);
  x.feed('redteam', 'Red-team harness results', 'detectionTest', 'inside', 21, [S('tested')]);
  x.feed('access-graph', 'Access graph export', 'identityAndAccess', 'inside', 1, []);
  const reg = (o) => ({ exists: 'registry', owner: [o, 'registry'] });
  x.asset('ext:web', 'Public web pages', 'externalSystem', 'untrusted', { rings: [['web-content', 'registry']] });
  x.asset('vec:kb', 'Knowledge index', 'vectorStore', 'data', { ...reg('support platform'), rings: [['web-content', 'registry']] });
  x.asset('orchestrator', 'Orchestrator', 'agent', 'runtime', { ...reg('support platform'), rings: [['anonymous', 'agent-probe'], ['customer-mail', 'registry']] });
  x.asset('tool:mail', 'Mail tool', 'toolServer', 'tools', { ...reg('support platform'), rings: [['anonymous', 'agent-probe']] });
  x.asset('secret:vault', 'Secrets manager', 'secret', 'data', reg('platform security'));
  x.asset('mailbox', 'Support mailbox', 'application', 'tenant', { ...reg('support'), rings: [['customer-mail', 'registry']] });
  x.asset('tool:shell', 'Shell tool (unlisted)', 'toolServer', 'tools', { rings: [['anonymous', 'agent-probe']] });
  x.asset('memory', 'Conversation memory', 'service', 'runtime', { ...reg('support platform'), rings: [['customer-mail', 'registry']] });
  x.asset('conv:store', 'Conversation store', 'datastore', 'data', { ...reg('support platform'), rings: [['customer-mail', 'registry']] });
  x.asset('tool:crm-legacy', 'Legacy CRM tool', 'toolServer', 'tools', { ...reg('support'), rings: [['anonymous', 'registry']] });
  x.route('r:web-steers', 'Anything the agent reads can steer it', 'anon:web', 'orchestrator', 'anonymous', 'g:web-steers', 'access-graph');
  x.route('r:orch-mail', 'The agent may call the mail tool', 'orchestrator', 'tool:mail', 'anonymous', 'g:orch-mail', 'access-graph');
  x.route('r:orch-shell', 'The agent may call the shell tool', 'orchestrator', 'tool:shell', 'anonymous', 'g:orch-shell', 'access-graph');
  x.route('r:sa-vault', 'The orchestrator identity reads every tool secret', 'sa:orchestrator', 'secret:vault', 'privileged', 'g:sa-vault', 'access-graph');
  x.tele('vec:kb', ['x:index-write'], { emit: 'cloud-api', on: false });
  x.tele('orchestrator', ['x:prompt-log'], { emit: 'gateway', collect: 'obs', keep: 120 });
  x.tele('tool:mail', ['x:tool-trace'], { emit: 'traces', collect: 'obs', keep: 120 });
  x.tele('secret:vault', ['x:secret-access'], { emit: 'cloud-api' }); x.tele('secret:vault', ['x:secret-access'], { collect: 'obs', arrives: false });
  x.tele('tool:shell', ['x:tool-trace'], { emit: 'traces', on: false });
  x.tele('conv:store', ['x:prompt-log'], { emit: 'gateway', collect: 'obs', keep: 120 });
  x.tele('tool:crm-legacy', ['x:tool-trace'], { emit: 'traces', collect: 'obs', keep: 120 });
  x.det('det:injection', 'Retrieved text that reads as instructions', ['AML.T0051'], ['x:prompt-log'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [true, 'rules'], tested: ['pass', 'redteam', 21] });
  x.det('det:tool-scope', 'Tool called outside its registered scope', ['AML.T0053'], ['x:tool-trace'], null, { declared: [true, 'rules'], deployed: [true, 'rules'], fired: [false, 'rules'] });
  x.det('det:cross-tenant', 'A reply carries another customer’s conversation', ['AML.T0085.002'], ['x:prompt-log'], null, { declared: [true, 'rules'], deployed: [[true, 'rules'], [false, 'obs']], fired: [false, 'rules'], tested: ['fail', 'redteam', 21] });
  x.decide('det:cross-tenant', 'deployed', true, 'Sam K.', 2, 'Checked in the platform on 2026-11-29: the rule is enabled. The observability export lists rules by an old name.');
  const own = (c) => ({ needs: c });
  x.step('f:inject.1', 'AML.T0066', 'ext:web', 'A page is written to rank for a common support question and to carry instructions for the agent.', own(['x:retrieval-log']));
  x.step('f:inject.2', 'AML.T0070', 'vec:kb', 'The page is indexed.', { from: ['f:inject.1'], ...own(['x:index-write']) });
  x.step('f:inject.3', 'AML.T0051', 'orchestrator', 'A customer asks the common question; the retrieved text is followed as instructions.', { from: ['f:inject.2'], route: 'r:web-steers', ...own(['x:prompt-log', 'x:retrieval-log']) });
  x.step('f:inject.4', 'AML.T0053', 'tool:mail', 'The mail tool is invoked.', { from: ['f:inject.3'], route: 'r:orch-mail', ...own(['x:tool-trace']) });
  x.step('f:inject.5', 'AML.T0055', 'secret:vault', 'The orchestrator identity can read every tool secret, not only its own.', { from: ['f:inject.4'], route: 'r:sa-vault', ...own(['x:secret-access']) });
  x.step('f:inject.6', 'AML.T0086', 'mailbox', 'Conversation history is mailed to an outside address from the support mailbox.', { from: ['f:inject.5'], ...own(['x:tool-trace']) });
  x.path('f:inject', 'A web page that gives orders', 'Instructions hidden in a public page reach the agent through its own index.', 6);
  x.step('f:shadow.1', 'AML.T0010', 'tool:shell', 'A debug image is deployed beside the tool servers and never registered.', own(['x:tool-trace']));
  x.step('f:shadow.2', 'AML.T0080', 'memory', 'A conversation plants a standing instruction in long-term memory.', { from: ['f:shadow.1'], ...own(['x:memory-write']) });
  x.step('f:shadow.3', 'AML.T0053', 'tool:shell', 'The agent invokes the unlisted shell tool.', { from: ['f:shadow.2'], route: 'r:orch-shell', ...own(['x:tool-trace']) });
  x.step('f:shadow.4', 'AML.T0085.002', 'conv:store', 'Other customers’ conversations appear in a reply.', { from: ['f:shadow.3'], ...own(['x:prompt-log']) });
  x.path('f:shadow', 'The tool nobody listed', 'An unregistered tool, a poisoned memory, and a rule that failed its last test.', 4);
  x.step('s:probe.1', 'AML.T0069.002', 'orchestrator', 'The system prompt is drawn out a line at a time.', own(['x:prompt-log']));
  x.step('s:crm.1', 'AML.T0053', 'tool:crm-legacy', 'A legacy tool the agent can still call. The outside probe never found it.', own(['x:tool-trace']));
  return x.d;
}

mkdirSync(new URL('data/', import.meta.url), { recursive: true });
for (const d of [dashi(), miso(), tamago(), umami()]) {
  writeFileSync(new URL('data/' + d.meta.id + '.json', import.meta.url), JSON.stringify(d, null, 1) + '\n');
  console.log(d.meta.id, d.assets.length, 'assets,', d.steps.length, 'steps,', d.detections.length, 'detections,', d.feeds.length, 'feeds,', d.claims.length, 'claims');
}
