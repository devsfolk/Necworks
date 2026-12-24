import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import type {z} from 'zod';
import {createPublicSchemas, documentTypes, documentVisible, mergeDocuments, validateStoredDocument} from './public-content.mjs';
import {getPublicSupabaseClient} from './supabase/public';

type Schemas = ReturnType<typeof createPublicSchemas>;
export type DocumentType = keyof Schemas;
export type Knowledge = z.infer<Schemas['knowledge']>;
export type Industry = z.infer<Schemas['industries']>;
export type Project = z.infer<Schemas['projects']>;
export type PublicDocument = Knowledge | Industry | Project;
export type SourcedDocument = PublicDocument & {source: 'git' | 'supabase'; visibilityPaths?: string[]};

export async function getGitDocuments<T extends DocumentType>(type: T): Promise<Array<z.infer<Schemas[T]>>> {
  const directory = path.join(process.cwd(), 'content', type);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.json')).sort();
  const schema = createPublicSchemas(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '')[type];
  const documents = await Promise.all(files.map(async (file) => {
    const item = schema.parse(JSON.parse(await readFile(path.join(directory, file), 'utf8')));
    const expected = type === 'projects' && file === '_example-project.json' ? 'example-project' : path.basename(file, '.json');
    if (item.slug !== expected) throw new Error(`${file}: slug must match the filename`);
    return item;
  }));
  return documents as Array<z.infer<Schemas[T]>>;
}

export async function getDocuments<T extends DocumentType>(type: T): Promise<Array<z.infer<Schemas[T]> & {source: 'git' | 'supabase'}>> {
  const git = await getGitDocuments(type);
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  let rows: unknown[] = [];
  try {
    const client = getPublicSupabaseClient();
    if (client) {
      const {data, error} = await client.from('content_items').select('type,slug,data,status,published_at')
        .eq('type', documentTypes[type]).eq('status', 'published').abortSignal(AbortSignal.timeout(5000));
      if (!error && data) rows = data;
    }
  } catch {
    // Git remains available when the public database is unavailable.
  }
  rows = rows.filter((row) => {
    const result = validateStoredDocument(type, row, storage);
    if (!result.success) {
      const slug = row && typeof row === 'object' && 'slug' in row && typeof row.slug === 'string' &&
        /^[a-z0-9-]{1,160}$/.test(row.slug) ? row.slug : 'invalid';
      console.warn('[content validation]', documentTypes[type], slug, result.paths?.join(', ') ?? 'record');
    }
    return result.success;
  });
  return mergeDocuments(type, git, rows, storage) as Array<z.infer<Schemas[T]> & {source: 'git' | 'supabase'}>;
}

export async function getPublishedDocuments<T extends DocumentType>(type: T) {
  return (await getDocuments(type)).filter((item) => documentVisible(item));
}

export async function getDocument<T extends DocumentType>(type: T, slug: string) {
  return (await getDocuments(type)).find((item) => item.slug === slug) ?? null;
}

export const getAllArticles = () => getDocuments('knowledge');
export const getAllIndustries = () => getDocuments('industries');
export const getAllProjects = () => getDocuments('projects');

export {documentTitle} from './document-title';
