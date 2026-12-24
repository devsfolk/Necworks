import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import type {z} from 'zod';
import {createPublicSchemas, documentAvailable, documentVisible} from './public-content.mjs';

type Schemas = ReturnType<typeof createPublicSchemas>;
export type DocumentType = keyof Schemas;
export type Knowledge = z.infer<Schemas['knowledge']>;
export type Industry = z.infer<Schemas['industries']>;
export type Project = z.infer<Schemas['projects']>;
export type PublicDocument = Knowledge | Industry | Project;

export async function getDocuments<T extends DocumentType>(type: T): Promise<Array<z.infer<Schemas[T]>>> {
  const directory = path.join(process.cwd(), 'content', type);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.json')).sort();
  const schema = createPublicSchemas(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '')[type];
  const documents = await Promise.all(files.map(async (file) => {
    const item = schema.parse(JSON.parse(await readFile(path.join(directory, file), 'utf8')));
    const expected = type === 'projects' && file === '_example-project.json' ? 'example-project' : path.basename(file, '.json');
    if (item.slug !== expected) throw new Error(`${file}: slug must match the filename`);
    return item;
  }));
  return documents.filter((item) => documentAvailable(item)) as Array<z.infer<Schemas[T]>>;
}

export async function getPublishedDocuments<T extends DocumentType>(type: T) {
  return (await getDocuments(type)).filter((item) => documentVisible(item));
}

export async function getDocument<T extends DocumentType>(type: T, slug: string) {
  return (await getDocuments(type)).find((item) => item.slug === slug) ?? null;
}

export function documentTitle(item: PublicDocument) {
  return 'title_en' in item ? {en: item.title_en, ur: item.title_ur} : {en: item.name_en, ur: item.name_ur};
}
