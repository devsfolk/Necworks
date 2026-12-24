import {z} from 'zod';
import {createMachineSchema} from './machine-content.mjs';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const date = z.string().datetime({offset: true});
const base = {
  slug, status: z.enum(['draft', 'published']), published_at: date.nullable().default(null),
  updated_at: date.optional()
};
const texts = {
  summary_en: z.string().default(''), summary_ur: z.string().default(''),
  body_en: z.string().default(''), body_ur: z.string().default('')
};
const faq = z.array(z.object({
  q_en: z.string(), a_en: z.string(), q_ur: z.string().default(''), a_ur: z.string().default('')
})).default([]);
const related = z.array(slug).default([]);

function requirePublishedDate(item, ctx) {
  if (item.status === 'published' && !item.published_at) {
    ctx.addIssue({code: 'custom', path: ['published_at'], message: 'Published content needs a publication date'});
  }
}

export function createPublicSchemas(storageUrl = '', allowUndatedPublished = false, forAdmin = false) {
  const media = createMachineSchema(storageUrl).shape.media.unwrap().element;
  const publication = allowUndatedPublished ? () => {} : requirePublishedDate;
  const title = forAdmin ? z.string().default('') : z.string().trim().min(1);
  return {
    knowledge: z.object({
      ...base, ...texts, title_en: title, title_ur: z.string().default(''),
      category: z.enum(['explainer', 'guide', 'glossary', 'news']).default('explainer'), related_machines: related, faq,
      cover: media.optional(), media: z.array(media).max(12).default([])
    }).superRefine(publication),
    industries: z.object({
      ...base, ...texts, name_en: title, name_ur: z.string().default(''),
      related_machines: related, faq, media: z.array(media).max(12).default([])
    }).superRefine(publication),
    projects: z.object({
      ...base, ...texts, name_en: title, name_ur: z.string().default(''),
      location: z.string().default(''), year: z.number().int().optional(),
      machines_used: related, customer_name: z.string().optional(),
      customer_permission: z.boolean().default(false),
      facts: z.array(z.object({label_en: z.string(), label_ur: z.string().default(''), value: z.string()})).default([]),
      media: z.array(media).max(12).default([]), faq
    }).superRefine(publication)
  };
}

export function documentVisible(item, now = Date.now()) {
  return item.status === 'published' && (!item.published_at || Date.parse(item.published_at) <= now);
}

export function documentAvailable(item, now = Date.now()) {
  return !item.published_at || Date.parse(item.published_at) <= now;
}

export function publicProjectCustomer(project) {
  return project.customer_permission && project.customer_name?.trim() ? project.customer_name : null;
}

export const documentTypes = {knowledge: 'article', industries: 'industry', projects: 'project'};

export function storedDocumentInput(type, row) {
  if (!row || row.type !== documentTypes[type] || !row.data || typeof row.data !== 'object') return null;
  if (row.published_at && !Number.isFinite(Date.parse(row.published_at))) return null;
  const input = {
    ...row.data, slug: row.slug, status: row.status,
    published_at: row.published_at ? new Date(row.published_at).toISOString() : null
  };
  if (type === 'knowledge') {
    input.title_en ??= input.name_en;
    input.title_ur ??= input.name_ur;
  }
  return input;
}

export function validateStoredDocument(type, row, storageUrl = '') {
  const input = storedDocumentInput(type, row);
  if (!input) return {success: false, paths: ['record']};
  const result = createPublicSchemas(storageUrl, true)[type].safeParse(input);
  if (result.success) return {success: true, data: result.data};
  return {success: false, paths: [...new Set(result.error.issues.map((issue) => issue.path.join('.') || 'record'))]};
}

export function parseStoredDocument(type, row, storageUrl = '') {
  const parsed = validateStoredDocument(type, row, storageUrl);
  return parsed.success ? parsed.data : null;
}

export function parseAdminDocument(type, row, storageUrl = '') {
  const input = storedDocumentInput(type, row);
  if (!input) return null;
  const schema = createPublicSchemas(storageUrl, true, true)[type];
  let parsed = schema.safeParse(input);
  // Keep an existing row reachable for repair when optional fields are malformed.
  while (!parsed.success) {
    const key = parsed.error.issues[0]?.path[0];
    if (typeof key !== 'string' || ['slug', 'status'].includes(key) || !(key in input)) return null;
    delete input[key];
    parsed = schema.safeParse(input);
  }
  return parsed.data;
}

export function buildDocumentRecord(type, input, storageUrl = '', now = new Date().toISOString()) {
  const raw = {...input};
  if (raw.status === 'published' && !raw.published_at) raw.published_at = now;
  const parsed = createPublicSchemas(storageUrl)[type].safeParse(raw);
  if (!parsed.success) return {success: false, paths: [...new Set(parsed.error.issues.map((issue) => issue.path.join('.') || 'record'))]};
  const item = parsed.data;
  if ('facts' in item) item.facts = item.facts.filter((fact) => fact.value.trim());
  return {success: true, item, record: {
    type: documentTypes[type], slug: item.slug, status: item.status, published_at: item.published_at, data: item
  }};
}

export function previewHref(collection, slug, source = 'supabase') {
  return `/admin/${collection}/${encodeURIComponent(slug)}/preview${source === 'git' ? '?source=git' : ''}`;
}

export function visibilityMessage(item, paths = []) {
  if (paths.length) return 'Missing or invalid required field: ' + paths.join(', ');
  if (item.status === 'draft') return 'Draft — hidden from public lists.';
  if (!documentVisible(item)) return 'Future publish date — hidden until that date.';
  return 'OK and public.';
}

export function mergeDocuments(type, gitItems = [], rows = [], storageUrl = '', now = Date.now()) {
  const items = new Map(gitItems.map((item) => [item.slug, {...item, source: 'git'}]));
  for (const row of rows) {
    const parsed = validateStoredDocument(type, row, storageUrl);
    if (parsed.success) items.set(parsed.data.slug, {...parsed.data, source: 'supabase'});
  }
  return [...items.values()].filter((item) => documentAvailable(item, now))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (char) => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'}[char]));
}
