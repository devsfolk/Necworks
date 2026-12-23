import assert from 'node:assert/strict';
import {mergeMachines, publishedMachines} from '../src/lib/machine-content.mjs';
import {slugFromName, karachiDateToIso, isoToKarachiDate, localizedField, filterEmptySpecs, isMachineVisible} from '../src/lib/machine-editor-helpers.mjs';

const machine = {
  slug: 'example', status: 'published', name_en: 'Example', name_ur: 'مثال',
  category: '', summary_en: '', summary_ur: '', specs: [], parts: [], faq: [], media: []
};
const rows = [
  {type: 'machine', slug: 'example', status: 'published', published_at: null, data: {...machine, name_en: 'Override'}},
  {type: 'machine', slug: 'invalid', status: 'published', data: {...machine, name_en: ''}},
  {type: 'machine', slug: 'future', status: 'published', published_at: '2099-01-01T00:00:00Z', data: machine},
  {type: 'machine', slug: 'draft', status: 'draft', data: machine}
];
const merged = mergeMachines([machine, {...machine, slug: 'git-draft', status: 'draft'}], rows, '', Date.parse('2026-01-01'));
assert.equal(merged.find(({slug}) => slug === 'example').name_en, 'Override');
assert.equal(merged.find(({slug}) => slug === 'example').source, 'supabase');
assert.deepEqual(merged.map(({slug}) => slug), ['example', 'git-draft']);
assert.deepEqual(publishedMachines(merged).map(({slug}) => slug), ['example']);
assert.equal(mergeMachines([machine], [], '')[0].source, 'git');
assert.equal(slugFromName('Circular Loom  200'), 'circular-loom-200');
assert.equal(karachiDateToIso('2026-12-23'), '2026-12-22T19:00:00.000Z');
assert.equal(isoToKarachiDate('2026-12-22T19:00:00.000Z'), '2026-12-23');
assert.throws(() => karachiDateToIso('2026-02-30'));
assert.equal(karachiDateToIso(''), undefined);
assert.deepEqual(localizedField('ur', 'English', '  '), {text: 'English', lang: 'en', dir: 'ltr'});
assert.deepEqual(localizedField('ur', 'English', 'اردو'), {text: 'اردو', lang: 'ur', dir: 'rtl'});
assert.deepEqual(filterEmptySpecs([{value: ' '}, {value: 'provided'}]), [{value: 'provided'}]);
assert.equal(isMachineVisible({status: 'published', published_at: '2099-01-01T00:00:00Z'}, 0), false);
assert.equal(isMachineVisible({status: 'draft'}), false);
assert.equal(isMachineVisible({status: 'published'}), true);
assert.equal(mergeMachines([], [{type: 'machine', slug: 'english-only', status: 'published', data: {...machine, name_ur: ''}}])[0].slug, 'english-only');
const storage = 'https://example.supabase.co';
const photo = {url: storage + '/storage/v1/object/public/media/machines/example/1.webp', width: 960, height: 640, alt_en: 'Example', kind: 'photo'};
const withPhoto = mergeMachines([], [{type: 'machine', slug: 'example', status: 'published', data: {...machine, name_ur: '', media: [photo]}}], storage);
assert.equal(withPhoto[0].media[0].url, photo.url);
assert.equal(withPhoto[0].media[0].alt_ur, '');
assert.equal(mergeMachines([], [{type: 'machine', slug: 'example', status: 'published', data: {...machine, media: [{...photo, url: 'https://other.example/media/1.webp'}]}}], storage).length, 0);
console.log('Content merge test passed (overrides, invalid rows, drafts and fallback).');
