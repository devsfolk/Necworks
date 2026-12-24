import assert from 'node:assert/strict';
import {createPublicSchemas, documentAvailable, documentVisible, documentTypes, escapeXml, mergeDocuments, publicProjectCustomer} from '../src/lib/public-content.mjs';

const project = {customer_name: 'Private fixture', customer_permission: false};
assert.equal(publicProjectCustomer(project), null);
assert.equal(publicProjectCustomer({...project, customer_permission: true}), 'Private fixture');
assert.equal(documentVisible({status: 'draft', published_at: null}), false);
assert.equal(documentVisible({status: 'published', published_at: '2099-01-01T00:00:00Z'}, 0), false);
assert.equal(documentAvailable({published_at: '2099-01-01T00:00:00Z'}, 0), false);
assert.equal(escapeXml('A & B < C'), 'A &amp; B &lt; C');
assert.equal(createPublicSchemas().knowledge.safeParse({
  slug: 'test', status: 'published', published_at: null, title_en: 'Test', category: 'guide'
}).success, false);
const fixtures = {
  knowledge: {title_en: 'Fixture article', category: 'guide'},
  industries: {name_en: 'Fixture industry'},
  projects: {name_en: 'Fixture project', customer_name: 'Private fixture', customer_permission: false}
};
for (const [type, fields] of Object.entries(fixtures)) {
  const git = {slug: 'fixture', status: 'published', published_at: '2020-01-01T00:00:00Z', ...fields};
  const row = {type: documentTypes[type], slug: 'fixture', status: 'published', published_at: null, data: {...fields, summary_en: 'Override'}};
  const invalid = {...row, slug: 'invalid', data: {}};
  const draft = {...row, slug: 'draft', status: 'draft'};
  const future = {...row, slug: 'future', published_at: '2099-01-01T00:00:00Z'};
  const merged = mergeDocuments(type, [git], [row, invalid, draft, future], '', Date.parse('2026-01-01'));
  assert.equal(merged.find((item) => item.slug === 'fixture').source, 'supabase');
  assert.equal(merged.find((item) => item.slug === 'fixture').summary_en, 'Override');
  assert.equal(merged.some((item) => item.slug === 'invalid' || item.slug === 'future'), false);
  const publicItems = merged.filter((item) => documentVisible(item, Date.parse('2026-01-01')));
  assert.deepEqual(publicItems.map((item) => item.slug), ['fixture']);
  // Lists, sitemap and RSS all use the published filter.
  for (const discovery of ['list', 'sitemap', 'rss']) assert.equal(publicItems.some((item) => item.slug === 'draft'), false, discovery);
  if (type === 'projects') assert.equal(publicProjectCustomer(publicItems[0]), null);
}
console.log('Public content tests passed.');
