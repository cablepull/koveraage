#!/usr/bin/env python3
# Builds examples/reference.json from the published ATT&CK and ATLAS data. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
# A development tool, not part of the library. Needs Python 3 and PyYAML.
#   python3 tools/reference.py --enterprise enterprise-attack-20.1.json --ics ics-attack-20.1.json --atlas ATLAS-2026.11.yaml --want tools/techniques.json
# Every technique name, tactic, data component name and technique-to-component link in the output is copied from those files.
# Nothing is typed by hand. A technique id that is missing, revoked or deprecated in its source stops the build.
import argparse, hashlib, json, sys

def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()

def live(o): return not o.get('revoked') and not o.get('x_mitre_deprecated')
def ext(o):
    for r in o.get('external_references', []):
        if r.get('source_name') in ('mitre-attack', 'mitre-ics-attack'): return r.get('external_id')
    return None

def attack(path, framework, want, out):
    objs = json.load(open(path))['objects']
    version = next(o['x_mitre_version'] for o in objs if o['type'] == 'x-mitre-collection')
    by_id = {o['id']: o for o in objs}
    comps = {o['id']: o for o in objs if o['type'] == 'x-mitre-data-component' and live(o)}
    analytics = {o['id']: o for o in objs if o['type'] == 'x-mitre-analytic' and live(o)}
    techs = {ext(o): o for o in objs if o['type'] == 'attack-pattern' and live(o)}
    detects = {}
    for r in objs:
        if r['type'] == 'relationship' and r['relationship_type'] == 'detects' and live(r):
            detects.setdefault(r['target_ref'], []).append(by_id[r['source_ref']])
    for tid in want:
        t = techs.get(tid)
        if not t: sys.exit('%s is not a live technique in %s %s' % (tid, framework, version))
        needs, logs = [], {}
        for strategy in detects.get(t['id'], []):
            if not live(strategy): continue
            for aref in strategy.get('x_mitre_analytic_refs', []):
                for ls in analytics.get(aref, {}).get('x_mitre_log_source_references', []):
                    c = comps.get(ls.get('x_mitre_data_component_ref'))
                    if not c: continue
                    cid = ext(c)
                    if cid not in needs: needs.append(cid)
                    out['components'][cid] = {'name': c['name'], 'framework': framework}
        out['techniques'][tid] = {'name': t['name'], 'framework': framework, 'tactics': [p['phase_name'] for p in t.get('kill_chain_phases', [])], 'components': sorted(needs)}
    out['sources'].append({'framework': framework, 'version': version, 'file': path.split('/')[-1], 'sha256': sha(path),
                           'liveTechniques': len(techs), 'liveDataComponents': len(comps), 'liveDataSources': sum(1 for o in objs if o['type'] == 'x-mitre-data-source' and live(o))})

def atlas(path, want, out):
    import yaml
    d = yaml.safe_load(open(path))
    techs, tactics, rel = d['techniques'], d['tactics'], d['relationships']
    for tid in want:
        t = techs.get(tid)
        if not t: sys.exit('%s is not in ATLAS %s' % (tid, d['collection']['version']))
        ids = [r['target'] for r in (rel.get(tid) or {}).get('achieves', [])]
        out['techniques'][tid] = {'name': t['name'], 'framework': 'MITRE ATLAS', 'tactics': [tactics[x]['name'].lower().replace(' ', '-') for x in ids], 'components': []}
    out['sources'].append({'framework': 'MITRE ATLAS', 'version': d['collection']['version'], 'file': path.split('/')[-1], 'sha256': sha(path), 'liveTechniques': len(techs), 'liveDataComponents': 0, 'liveDataSources': 0})

p = argparse.ArgumentParser()
for a in ('enterprise', 'ics', 'atlas', 'want', 'date'): p.add_argument('--' + a, required=True)
a = p.parse_args()
want = json.load(open(a.want))
out = {'checkedAt': a.date, 'sources': [], 'techniques': {}, 'components': {},
       'notice': '© 2026 The MITRE Corporation. This work is reproduced and distributed with the permission of The MITRE Corporation.'}
attack(a.enterprise, 'MITRE ATT&CK Enterprise', want['enterprise'], out)
attack(a.ics, 'MITRE ATT&CK for ICS', want['ics'], out)
atlas(a.atlas, want['atlas'], out)
out['components'] = dict(sorted(out['components'].items()))
json.dump(out, open('examples/reference.json', 'w'), indent=1, ensure_ascii=False)
print(len(out['techniques']), 'techniques,', len(out['components']), 'data components')
for s in out['sources']: print(' ', s['framework'], s['version'], s['file'], 'live techniques', s['liveTechniques'], 'components', s['liveDataComponents'], 'data sources', s['liveDataSources'])
