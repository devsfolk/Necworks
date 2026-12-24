import assert from 'node:assert/strict';
import {createPublicSchemas, documentAvailable, documentVisible, escapeXml, publicProjectCustomer} from '../src/lib/public-content.mjs';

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
console.log('Public content tests passed.');
