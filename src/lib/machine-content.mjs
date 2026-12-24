import {z} from 'zod';
import {filterEmptySpecs} from './machine-editor-helpers.mjs';

export function isProjectMediaUrl(value, storageUrl = '') {
  try {
    if (!storageUrl) return false;
    const base = new URL(storageUrl);
    const url = new URL(value);
    return url.origin === base.origin && url.protocol === base.protocol &&
      url.pathname.startsWith('/storage/v1/object/public/media/') &&
      !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export function createMachineSchema(storageUrl = '', forAdmin = false) {
  const commonMedia = {
    alt_en: z.string().min(1),
    alt_ur: z.string().default(''),
    kind: z.enum(['photo', 'illustration', 'video']),
    youtube_id: z.string().regex(/^[A-Za-z0-9_-]{11}$/).optional()
  };
  const media = z.union([
    z.object({...commonMedia, file: z.string().min(1)}).strict(),
    z.object({
      ...commonMedia,
      url: z.string().refine((value) => isProjectMediaUrl(value, storageUrl), 'Use the project media storage URL'),
      width: z.number().int().positive(),
      height: z.number().int().positive()
    }).strict()
  ]);
  return z.object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    status: z.enum(['draft', 'published']),
    name_en: forAdmin ? z.string().default('') : z.string().trim().min(1),
    name_ur: z.string().default(''),
    category: z.string().default(''),
    summary_en: z.string().default(''),
    summary_ur: z.string().default(''),
    specs: z.array(z.object({label_en: z.string(), label_ur: z.string().default(''), value: z.string()})).default([]).transform(filterEmptySpecs),
    parts: z.array(z.string()).default([]),
    faq: z.array(z.object({q_en: z.string(), a_en: z.string(), q_ur: z.string().default(''), a_ur: z.string().default('')})).default([]),
    media: z.array(media).max(12).default([]),
    published_at: z.string().datetime({offset: true}).optional()
  });
}

export function validateStoredMachine(row, storageUrl = '', forAdmin = false) {
  if (!row || row.type !== 'machine' || !row.data || typeof row.data !== 'object') return null;
  if (row.published_at && !Number.isFinite(Date.parse(row.published_at))) return null;
  const parsed = createMachineSchema(storageUrl, forAdmin).safeParse({
    ...row.data, slug: row.slug, status: row.status,
    published_at: row.published_at ? new Date(row.published_at).toISOString() : undefined
  });
  return parsed.success ? {success: true, data: parsed.data} :
    {success: false, paths: [...new Set(parsed.error.issues.map((issue) => issue.path.join('.') || 'record'))]};
}

export function parseStoredMachine(row, storageUrl = '') {
  const parsed = validateStoredMachine(row, storageUrl);
  return parsed?.success ? parsed.data : null;
}

export function mergeMachines(gitMachines = [], rows = [], storageUrl = '', now = Date.now()) {
  const machines = new Map(gitMachines.map((machine) => [machine.slug, {...machine, source: 'git'}]));
  for (const row of rows) {
    if (!row || row.type !== 'machine' || row.status !== 'published') continue;
    if (row.published_at && (!Number.isFinite(Date.parse(row.published_at)) || Date.parse(row.published_at) > now)) continue;
    const machine = parseStoredMachine(row, storageUrl);
    if (machine) machines.set(machine.slug, {...machine, source: 'supabase'});
  }
  return [...machines.values()].filter((machine) => !machine.published_at || Date.parse(machine.published_at) <= now)
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export function publishedMachines(machines = []) {
  return machines.filter((machine) => machine.status === 'published');
}
