import {z} from 'zod';
import {createMachineSchema} from './machine-content.mjs';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const date = z.string().datetime({offset: true});
const base = {
  slug, status: z.enum(['draft', 'published']), published_at: date.nullable(),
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

export function createPublicSchemas(storageUrl = '', allowUndatedPublished = false) {
  const media = createMachineSchema(storageUrl).shape.media.element;
  const publication = allowUndatedPublished ? () => {} : requirePublishedDate;
  return {
    knowledge: z.object({
      ...base, ...texts, title_en: z.string().min(1), title_ur: z.string().default(''),
      category: z.enum(['explainer', 'guide', 'glossary', 'news']), related_machines: related, faq,
      cover: media.optional(), media: z.array(media).max(12).default([])
    }).superRefine(publication),
    industries: z.object({
      ...base, ...texts, name_en: z.string().min(1), name_ur: z.string().default(''),
      related_machines: related, faq, media: z.array(media).max(12).default([])
    }).superRefine(publication),
    projects: z.object({
      ...base, ...texts, name_en: z.string().min(1), name_ur: z.string().default(''),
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

export function parseStoredDocument(type, row, storageUrl = '') {
  if (!row || row.type !== documentTypes[type] || !row.data || typeof row.data !== 'object') return null;
  if (row.published_at && !Number.isFinite(Date.parse(row.published_at))) return null;
  const parsed = createPublicSchemas(storageUrl, true)[type].safeParse({
    ...row.data, slug: row.slug, status: row.status,
    published_at: row.published_at ? new Date(row.published_at).toISOString() : null
  });
  return parsed.success ? parsed.data : null;
}

export function mergeDocuments(type, gitItems = [], rows = [], storageUrl = '', now = Date.now()) {
  const items = new Map(gitItems.map((item) => [item.slug, {...item, source: 'git'}]));
  for (const row of rows) {
    const item = parseStoredDocument(type, row, storageUrl);
    if (item) items.set(item.slug, {...item, source: 'supabase'});
  }
  return [...items.values()].filter((item) => documentAvailable(item, now))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (char) => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'}[char]));
}
