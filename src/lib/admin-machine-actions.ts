'use server';

import {revalidatePath, revalidateTag} from 'next/cache';
import {createMachineSchema, isProjectMediaUrl, parseStoredMachine} from './machine-content.mjs';
import {requireAdmin} from './supabase/server';

type ActionResult = {ok: boolean; error?: string};
const failed = (error: string): ActionResult => ({ok: false, error});
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function refreshMachine(slug: string) {
  revalidateTag('public-content', {expire: 0});
  revalidatePath('/[locale]/machines', 'page');
  revalidatePath('/[locale]/machines/[slug]', 'page');
  for (const path of ['/machines', '/en/machines', '/ur/machines', `/machines/${slug}`, `/en/machines/${slug}`, `/ur/machines/${slug}`, '/sitemap.xml', '/llms.txt', '/admin/machines']) {
    revalidatePath(path);
  }
}

function mediaObjectPath(url: string, slug: string, base: string) {
  if (!isProjectMediaUrl(url, base)) return null;
  let pathname: string;
  try { pathname = decodeURIComponent(new URL(url).pathname); } catch { return null; }
  const prefix = `/storage/v1/object/public/media/machines/${slug}/`;
  if (!pathname.startsWith(prefix)) return null;
  const name = pathname.slice(prefix.length);
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name) && !name.includes('..') ? `machines/${slug}/${name}` : null;
}

export async function saveMachine(originalSlug: string | null, input: unknown): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const parsed = createMachineSchema(base).safeParse(input);
  if (!parsed.success) return failed('Check the machine fields and media details.');
  const machine = parsed.data;
  if (machine.status === 'published' && !machine.published_at) machine.published_at = new Date().toISOString();
  if (originalSlug && originalSlug !== machine.slug) return failed('The slug cannot be changed.');
  if (machine.media.some((item) => 'url' in item && !mediaObjectPath(item.url, machine.slug, base))) {
    return failed('Uploaded media must belong to this machine.');
  }
  const record = {type: 'machine', slug: machine.slug, status: machine.status, published_at: machine.published_at ?? null, data: machine};
  let previousUrls: string[] = [];
  if (originalSlug) {
    const {data: old, error} = await supabase.from('content_items').select('type,slug,data,status,published_at')
      .eq('type', 'machine').eq('slug', originalSlug).maybeSingle();
    if (error || !old) return failed('Dashboard machine not found.');
    const previous = parseStoredMachine(old, base);
    previousUrls = previous?.media.flatMap((item) => 'url' in item ? [item.url] : []) ?? [];
    const result = await supabase.from('content_items').update({...record, updated_at: new Date().toISOString()})
      .eq('type', 'machine').eq('slug', originalSlug);
    if (result.error) return failed('Could not save the machine.');
  } else {
    const result = await supabase.from('content_items').insert(record);
    if (result.error) return failed('Could not create the machine. The slug may already exist.');
  }
  refreshMachine(machine.slug);
  const retained = new Set(machine.media.flatMap((item) => 'url' in item ? [item.url] : []));
  const removed = previousUrls.filter((url) => !retained.has(url)).flatMap((url) => {
    const path = mediaObjectPath(url, machine.slug, base);
    return path ? [path] : [];
  });
  if (removed.length) await supabase.storage.from('media').remove(removed);
  return {ok: true};
}

export async function setMachineStatus(slug: string, status: 'draft' | 'published'): Promise<ActionResult> {
  const supabase = await requireAdmin();
  if (!slugPattern.test(slug) || !['draft', 'published'].includes(status)) return failed('Invalid machine.');
  const {data, error} = await supabase.from('content_items').select('type,slug,data,status,published_at')
    .eq('type', 'machine').eq('slug', slug).maybeSingle();
  const machine = parseStoredMachine(data, process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '');
  if (error || !machine) return failed('Dashboard machine not found.');
  return saveMachine(slug, {...machine, status});
}

export async function deleteMachine(slug: string): Promise<ActionResult> {
  const supabase = await requireAdmin();
  if (!slugPattern.test(slug)) return failed('Invalid machine.');
  const {data, error} = await supabase.from('content_items').delete().eq('type', 'machine').eq('slug', slug).select('slug');
  if (error || !data?.length) return failed('Could not delete the dashboard machine.');
  refreshMachine(slug);
  const bucket = supabase.storage.from('media');
  const {data: files, error: listError} = await bucket.list(`machines/${slug}`, {limit: 1000});
  if (listError) return failed('Machine deleted, but its media could not be listed.');
  const paths = (files ?? []).filter((file) => file.id && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(file.name) && !file.name.includes('..'))
    .map((file) => `machines/${slug}/${file.name}`);
  if (paths.length && (await bucket.remove(paths)).error) return failed('Machine deleted, but its media could not be removed.');
  return {ok: true};
}
