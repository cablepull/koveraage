#!/usr/bin/env python3
# Checks the ids the examples share with Topoyaki and Whoamami. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
# A development tool. Needs clones of the two sibling repositories.
#   python3 tools/check-family.py /path/to/topoyaki /path/to/whoamami
import json, sys
topo, who = sys.argv[1], sys.argv[2]
bad = 0
for c in ['dashi-labs', 'miso-mutual', 'tamago-water', 'umami-assist']:
    k = json.load(open('examples/data/%s.json' % c))
    t = json.load(open('%s/docs/examples/data/%s.json' % (topo, c)))
    w = json.load(open('%s/docs/examples/data/%s.json' % (who, c)))
    entities = {e['id'] for e in t['entities']}; bounds = {b['id'] for b in t['boundaries']}; flows = {f['id'] for f in t['flows']}
    tstep = {s['id']: (s['technique'], s['entity']) for f in t['flows'] for s in f['steps']}
    edges = {e['id'] for e in w['edges']}
    own_assets = [a['id'] for a in k['assets'] if a['id'] not in entities]
    stray_bounds = [b['id'] for b in k['boundaries'] if b['id'] not in bounds]
    stray_refs = [(r['id'], r['ref']) for r in k['routes'] if r.get('ref') and r['ref'] not in edges]
    stray_paths = [p['id'] for p in k['paths'] if p['id'] not in flows]
    differ = [(s['id'], tstep[s['id']], (s['technique'], s['asset'])) for s in k['steps'] if s['id'] in tstep and tstep[s['id']] != (s['technique'], s['asset'])]
    bad += len(stray_bounds) + len(stray_refs) + len(stray_paths)
    print('%s: %d of %d assets are Topoyaki entities (own: %s); %d boundaries, all Topoyaki\'s: %s; %d of %d routes carry a Whoamami edge id, unknown: %s; %d paths, all Topoyaki flows: %s; %d steps share a Topoyaki step id, differing: %s'
          % (c, len(k['assets']) - len(own_assets), len(k['assets']), own_assets, len(k['boundaries']), not stray_bounds, sum(1 for r in k['routes'] if r.get('ref')), len(k['routes']), stray_refs, len(k['paths']), not stray_paths,
             sum(1 for s in k['steps'] if s['id'] in tstep), differ))
sys.exit(1 if bad else 0)
