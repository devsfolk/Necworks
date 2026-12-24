import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import type {z} from 'zod';
import {createMachineSchema, mergeMachines, publishedMachines, validateStoredMachine} from './machine-content.mjs';
import {getPublicSupabaseClient} from './supabase/public';
export {getAllArticles, getAllIndustries, getAllProjects} from './public-documents';

export type MachineContent = z.infer<ReturnType<typeof createMachineSchema>>;
export type SourcedMachine = MachineContent & {source: 'git' | 'supabase'; visibilityPaths?: string[]};

const contentDirectory = path.join(process.cwd(), 'content', 'machines');

export async function getGitMachines(): Promise<MachineContent[]> {
  const filenames = (await readdir(contentDirectory)).filter((filename) => filename.endsWith('.json')).sort();
  const schema = createMachineSchema();
  return Promise.all(filenames.map(async (filename) => {
    const parsed = schema.parse(JSON.parse(await readFile(path.join(contentDirectory, filename), 'utf8')));
    if (parsed.slug !== path.basename(filename, '.json')) throw new Error(`${filename}: slug must match the filename`);
    return parsed;
  }));
}

export async function getAllMachines(): Promise<SourcedMachine[]> {
  const gitMachines = await getGitMachines();
  const storageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  let rows: unknown[] = [];
  try {
    const supabase = getPublicSupabaseClient();
    if (supabase) {
      const {data, error} = await supabase.from('content_items')
        .select('type,slug,data,status,published_at').eq('type', 'machine').eq('status', 'published')
        .abortSignal(AbortSignal.timeout(5000));
      if (!error && data) rows = data;
    }
  } catch {
    // The Git content remains available if the public database cannot be reached.
  }
  rows = rows.filter((row) => {
    const result = validateStoredMachine(row, storageUrl);
    if (!result?.success) {
      const slug = row && typeof row === 'object' && 'slug' in row && typeof row.slug === 'string' &&
        /^[a-z0-9-]{1,160}$/.test(row.slug) ? row.slug : 'invalid';
      console.warn('[content validation] machine', slug, result?.paths?.join(', ') ?? 'record');
    }
    return result?.success;
  });
  return mergeMachines(gitMachines, rows, storageUrl) as SourcedMachine[];
}

export async function getMachine(slug: string) {
  return (await getAllMachines()).find((machine) => machine.slug === slug) ?? null;
}

export async function getPublishedMachines() {
  return publishedMachines(await getAllMachines()) as SourcedMachine[];
}
