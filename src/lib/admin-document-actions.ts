'use server';

import {revalidatePath} from 'next/cache';
import {createPublicSchemas, documentTypes, parseStoredDocument} from './public-content.mjs';
import {isProjectMediaUrl} from './machine-content.mjs';
import type {DocumentType} from './public-documents';
import {requireAdmin} from './supabase/server';

type Result = {ok: boolean; error?: string};
const fail = (error: string): Result => ({ok: false, error});
const folders = {knowledge: 'articles', industries: 'industries', projects: 'projects'} as const;
const validSlug = (slug: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const validType = (type: string): type is DocumentType => Object.hasOwn(folders, type);

function objectPath(url: string, type: DocumentType, slug: string, base: string) {
  if (!isProjectMediaUrl(url, base)) return null;
  try {
    const pathname = decodeURIComponent(new URL(url).pathname);
    const prefix = `/storage/v1/object/public/media/${folders[type]}/${slug}/`;
    if (!pathname.startsWith(prefix)) return null;
    const name = pathname.slice(prefix.length);
    return /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name) && !name.includes('..') ? `${folders[type]}/${slug}/${name}` : null;
  } catch { return null; }
}

function refresh(type: DocumentType, slug: string) {
  for (const path of [`/${type}`, `/en/${type}`, `/ur/${type}`, `/${type}/${slug}`,
    `/en/${type}/${slug}`, `/ur/${type}/${slug}`, '/sitemap.xml', '/rss.xml', '/llms.txt',
    `/admin/${folders[type]}`]) revalidatePath(path);
}

type MediaReference = {url: string} | {file: string};
function mediaUrls(item: {media?: MediaReference[]; cover?: MediaReference} | null) {
  return [...(item?.media ?? []), ...(item?.cover ? [item.cover] : [])]
    .flatMap((entry) => 'url' in entry ? [entry.url] : []);
}

export async function saveDocument(type: DocumentType, originalSlug: string | null, input: unknown): Promise<Result> {
  const client = await requireAdmin();
  if (!validType(type) || !input || typeof input !== 'object') return fail('Invalid content.');
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const raw = {...input} as Record<string, unknown>;
  if (raw.status === 'published' && !raw.published_at) raw.published_at = new Date().toISOString();
  const parsed = createPublicSchemas(base)[type].safeParse(raw);
  if (!parsed.success) return fail('Check the content fields and photo details.');
  const item = parsed.data;
  if (originalSlug && originalSlug !== item.slug) return fail('The slug cannot be changed.');
  if (mediaUrls(item).some((url) => !objectPath(url, type, item.slug, base))) return fail('Uploaded photos must belong to this item.');
  if ('facts' in item) item.facts = item.facts.filter((fact) => fact.value.trim());
  const record = {type: documentTypes[type], slug: item.slug, status: item.status, published_at: item.published_at, data: item};
  let previous: string[] = [];
  if (originalSlug) {
    const {data, error} = await client.from('content_items').select('type,slug,data,status,published_at')
      .eq('type', documentTypes[type]).eq('slug', originalSlug).maybeSingle();
    if (error || !data) return fail('Dashboard content not found.');
    previous = mediaUrls(parseStoredDocument(type, data, base));
    const result = await client.from('content_items').update({...record, updated_at: new Date().toISOString()})
      .eq('type', documentTypes[type]).eq('slug', originalSlug);
    if (result.error) return fail('Could not save the content.');
  } else {
    const result = await client.from('content_items').insert(record);
    if (result.error) return fail('Could not create the content. The slug may already exist.');
  }
  refresh(type, item.slug);
  const retained = new Set(mediaUrls(item));
  const removed = previous.filter((url) => !retained.has(url)).flatMap((url) => {
    const path = objectPath(url, type, item.slug, base);
    return path ? [path] : [];
  });
  if (removed.length && (await client.storage.from('media').remove(removed)).error) {
    return fail('Content saved, but removed photos could not be deleted from storage.');
  }
  return {ok: true};
}

export async function setDocumentStatus(type: DocumentType, slug: string, status: 'draft' | 'published'): Promise<Result> {
  const client = await requireAdmin();
  if (!validType(type) || !validSlug(slug) || !['draft', 'published'].includes(status)) return fail('Invalid content.');
  const {data, error} = await client.from('content_items').select('type,slug,data,status,published_at')
    .eq('type', documentTypes[type]).eq('slug', slug).maybeSingle();
  const item = parseStoredDocument(type, data, process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '');
  if (error || !item) return fail('Dashboard content not found.');
  return saveDocument(type, slug, {...item, status});
}

export async function deleteDocument(type: DocumentType, slug: string): Promise<Result> {
  const client = await requireAdmin();
  if (!validType(type) || !validSlug(slug)) return fail('Invalid content.');
  const bucket = client.storage.from('media');
  const {data: files, error: listError} = await bucket.list(`${folders[type]}/${slug}`, {limit: 1000});
  if (listError) return fail('Could not list uploaded photos. Nothing was deleted.');
  const paths = (files ?? []).filter((file) => file.id && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(file.name) && !file.name.includes('..'))
    .map((file) => `${folders[type]}/${slug}/${file.name}`);
  const {data, error} = await client.from('content_items').delete().eq('type', documentTypes[type]).eq('slug', slug).select('slug');
  if (error || !data?.length) return fail('Could not delete the dashboard content.');
  refresh(type, slug);
  if (paths.length && (await bucket.remove(paths)).error) return fail('Content deleted, but its photos could not be removed.');
  return {ok: true};
}
