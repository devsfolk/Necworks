import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import {serverRealtime} from '../src/lib/supabase/transport.mjs';
import {buildDocumentRecord, createPublicSchemas, documentAvailable, documentVisible, documentTypes, escapeXml, mergeDocuments, parseAdminDocument, previewHref, publicProjectCustomer, validateStoredDocument, visibilityMessage} from '../src/lib/public-content.mjs';

assert.doesNotThrow(() => createClient('https://example.supabase.co', 'test-anon-key', {
  realtime: serverRealtime, auth: {persistSession: false, autoRefreshToken: false}
}));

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
for (const [type, collection, titleField] of [
  ['knowledge', 'articles', 'title_en'], ['industries', 'industries', 'name_en'], ['projects', 'projects', 'name_en']
]) {
  const saved = buildDocumentRecord(type, {
    slug: 'test-item', status: 'published', [titleField]: 'Test item'
  }, '', '2026-01-01T00:00:00.000Z');
  assert.equal(saved.success, true, type);
  assert.equal(saved.record.type, documentTypes[type]);
  assert.equal(validateStoredDocument(type, saved.record).success, true);
  const publicItems = mergeDocuments(type, [], [saved.record], '', Date.parse('2026-01-02')).filter((item) => documentVisible(item, Date.parse('2026-01-02')));
  assert.equal(publicItems[0].slug, 'test-item');
  if (type === 'knowledge') assert.equal(publicItems[0].category, 'explainer');
  const draft = {...saved.record, status: 'draft', published_at: null, data: {...saved.record.data, status: 'published'}};
  assert.equal(parseAdminDocument(type, draft).status, 'draft');
  assert.equal(visibilityMessage(parseAdminDocument(type, draft)), 'Draft — hidden from public lists.');
  assert.equal(mergeDocuments(type, [], [draft]).filter(documentVisible).length, 0);
  const href = previewHref(collection, 'test-item');
  assert.equal(href, '/admin/' + collection + '/test-item/preview');
  assert.equal(existsSync('src/app/admin/(protected)/[collection]/[slug]/preview/page.tsx'), true);
}
assert.equal(previewHref('machines', 'test-item'), '/admin/machines/test-item/preview');
assert.equal(existsSync('src/app/admin/(protected)/machines/[slug]/preview/page.tsx'), true);
assert.equal(previewHref('articles', 'test-item', 'git'), '/admin/articles/test-item/preview?source=git');
assert.equal(visibilityMessage({status: 'published', published_at: '2099-01-01T00:00:00Z'}), 'Future publish date — hidden until that date.');
const invalid = validateStoredDocument('knowledge', {type: 'article', slug: 'test-item', status: 'published', published_at: null, data: {}});
assert.equal(invalid.success, false);
assert.ok(invalid.paths.includes('title_en'));
assert.equal(visibilityMessage({status: 'published'}, invalid.paths), 'Missing or invalid required field: title_en');
console.log('Public content tests passed.');
