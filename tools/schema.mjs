// Writes schema/dataset.schema.json. The enumerations come from the engine, so the schema cannot drift from it.
// Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
//   node tools/schema.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const V = createRequire(import.meta.url)('../src/engine.js').vocabulary;
const str = { type: 'string', minLength: 1 }, time = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z$', description: 'UTC, to the second, exactly this form.' };
const days = { type: 'integer', minimum: 0 }, ids = { type: 'array', items: str };
const scope = { type: 'object', description: 'What the entry covers. Absent means everything.', properties: { all: { const: true }, boundaries: ids, assets: ids }, anyOf: [{ required: ['all'] }, { required: ['boundaries'] }, { required: ['assets'] }] };
const item = (required, properties) => ({ type: 'object', required: ['id', ...required], properties: { id: str, ...properties } });
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'https://cablepull.github.io/koveraage/dataset.schema.json', title: 'Koveraage dataset, input contract 1',
  description: 'One JSON document. Koveraage reads it and collects, stores and queries nothing else. The schema checks shape; the engines\' validator also checks that every id that is referred to exists, and reports every problem with its path. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0.',
  type: 'object', required: ['koveraage', 'meta', 'feeds', 'assets'],
  properties: {
    koveraage: { const: '1' },
    meta: { type: 'object', required: ['id', 'asOf'], properties: { id: str, title: { type: 'string' }, description: { type: 'string' }, asOf: time, disclaimer: { type: 'string' }, retentionDays: { ...days, default: 90 }, validationDays: { ...days, default: 180 }, staleDays: { ...days, default: 30 },
      pivots: { type: 'array', items: { type: 'object', properties: { family: { type: 'string' }, on: { enum: ['asset', 'route'] }, label: { type: 'string' }, template: { type: 'string', description: '{ref} is replaced by the ref of the selected asset or route.' } } } } } },
    reference: { type: 'object', description: 'Which published references the technique and component names were copied from. Not read by the engines.' },
    rings: { type: 'array', description: 'Rings this dataset adds to the core rings, or core rings it redefines by id.', items: item(['axis', 'rank'], { name: { type: 'string' }, axis: str, rank: { type: 'integer', minimum: 0, description: '0 is the most exposed ring of its axis.' } }) },
    boundaries: { type: 'array', items: item([], { name: { type: 'string' }, parent: str }) },
    feeds: { type: 'array', items: item(['class', 'vantage'], { name: { type: 'string' }, class: { enum: V.feedClasses }, vantage: { enum: V.vantages },
      speaksFor: { type: 'array', description: 'What this feed would list if it were there. Only then does its silence count as absence.', items: { type: 'object', required: ['attribute'], properties: { attribute: { enum: V.speaksFor }, scope, components: ids, rings: ids } } } }) },
    components: { type: 'array', items: item([], { name: { type: 'string' }, source: { type: 'string', description: 'The reference the name was copied from, or "dataset".' } }) },
    techniques: { type: 'array', items: item([], { name: { type: 'string' }, framework: { type: 'string' }, tactics: { type: 'array', items: { type: 'string' } }, components: ids }) },
    assets: { type: 'array', items: item([], { name: { type: 'string' }, type: { type: 'string' }, boundary: str, ref: { type: 'string', description: 'The id of the same thing in another tool, such as Topoyaki.' } }) },
    routes: { type: 'array', items: item(['from', 'to', 'ring'], { name: { type: 'string' }, from: str, to: str, ring: str, ref: { type: 'string', description: 'The id of the same edge in another tool, such as Whoamami.' } }) },
    steps: { type: 'array', items: item(['technique', 'asset'], { technique: str, asset: str, route: str, needs: ids, from: ids, note: { type: 'string' } }) },
    paths: { type: 'array', items: item(['steps'], { name: { type: 'string' }, description: { type: 'string' }, ref: { type: 'string' }, steps: ids }) },
    detections: { type: 'array', items: item(['techniques', 'reads'], { name: { type: 'string' }, techniques: ids, reads: ids, scope }) },
    claims: { type: 'array', items: { type: 'object', required: ['subject', 'attribute', 'value', 'feed', 'observedAt'], properties: { subject: str,
      attribute: { type: 'string', description: 'Asset: exists, owner, exposure, emits:<component>, collects:<component>, retains:<component>. Route: exists. Detection: declared, deployed, fired, tested.' },
      value: { type: ['boolean', 'string', 'integer'] }, feed: str, observedAt: time, evidence: { description: 'Anything that lets a reader find the source record. Carried through untouched.' } } } },
    adjudications: { type: 'array', items: { type: 'object', required: ['subject', 'attribute', 'value', 'author', 'decidedAt'], properties: { subject: str, attribute: { type: 'string' }, value: { type: ['boolean', 'string', 'integer'] }, author: str, decidedAt: time, note: { type: 'string' } } } }
  }
};
mkdirSync(new URL('../schema/', import.meta.url), { recursive: true });
writeFileSync(new URL('../schema/dataset.schema.json', import.meta.url), JSON.stringify(schema, null, 1) + '\n');
console.log('schema/dataset.schema.json');
