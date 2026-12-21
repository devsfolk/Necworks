import assert from 'node:assert/strict';
import {mergeMachines, publishedMachines} from '../src/lib/machine-content.mjs';

const machine = {
  slug: 'example', status: 'published', name_en: 'Example', name_ur: 'مثال',
  category: '', summary_en: '', summary_ur: '', specs: [], parts: [], faq: [], media: []
};
const rows = [
  {type: 'machine', slug: 'example', status: 'published', published_at: null, data: {...machine, name_en: 'Override'}},
  {type: 'machine', slug: 'invalid', status: 'published', data: {...machine, name_ur: ''}},
  {type: 'machine', slug: 'future', status: 'published', published_at: '2099-01-01T00:00:00Z', data: machine},
  {type: 'machine', slug: 'draft', status: 'draft', data: machine}
];
const merged = mergeMachines([machine, {...machine, slug: 'git-draft', status: 'draft'}], rows, '', Date.parse('2026-01-01'));
assert.equal(merged.find(({slug}) => slug === 'example').name_en, 'Override');
assert.equal(merged.find(({slug}) => slug === 'example').source, 'supabase');
assert.deepEqual(merged.map(({slug}) => slug), ['example', 'git-draft']);
assert.deepEqual(publishedMachines(merged).map(({slug}) => slug), ['example']);
assert.equal(mergeMachines([machine], [], '')[0].source, 'git');
console.log('Content merge test passed (overrides, invalid rows, drafts and fallback).');
