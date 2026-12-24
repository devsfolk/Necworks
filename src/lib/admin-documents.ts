import {getGitDocuments, type DocumentType, type SourcedDocument} from './public-documents';
import {documentTypes, parseAdminDocument, validateStoredDocument} from './public-content.mjs';
import {requireAdmin} from './supabase/server';

export const documentFolders = {knowledge: 'articles', industries: 'industries', projects: 'projects'} as const;

export async function getAdminDocuments(type: DocumentType): Promise<SourcedDocument[]> {
  const supabase = await requireAdmin();
  const [git, result] = await Promise.all([
    getGitDocuments(type),
    supabase.from('content_items').select('type,slug,data,status,published_at').eq('type', documentTypes[type])
  ]);
  if (result.error) throw new Error('Could not load dashboard content.');
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const stored = (result.data ?? []).flatMap((row) => {
    const item = parseAdminDocument(type, row, storage);
    const validation = validateStoredDocument(type, row, storage);
    return item ? [{...item, source: 'supabase' as const, visibilityPaths: validation.success ? [] : validation.paths}] : [];
  });
  return [...git.map((item) => ({...item, source: 'git' as const})), ...stored]
    .sort((a, b) => a.slug.localeCompare(b.slug) || a.source.localeCompare(b.source));
}

export async function getAdminDocument(type: DocumentType, slug: string, source: 'git' | 'supabase' = 'supabase') {
  const client = await requireAdmin();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  if (source === 'git') {
    const item = (await getGitDocuments(type)).find((entry) => entry.slug === slug);
    return item ? {...item, source: 'git' as const} : null;
  }
  const {data, error} = await client.from('content_items').select('type,slug,data,status,published_at')
    .eq('type', documentTypes[type]).eq('slug', slug).maybeSingle();
  if (error || !data) return null;
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const item = parseAdminDocument(type, data, storage);
  const validation = validateStoredDocument(type, data, storage);
  return item ? {...item, source: 'supabase' as const, visibilityPaths: validation.success ? [] : validation.paths} : null;
}
