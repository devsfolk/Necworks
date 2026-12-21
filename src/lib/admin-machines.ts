import {getGitMachines, type SourcedMachine} from './content';
import {parseStoredMachine} from './machine-content.mjs';
import {requireAdmin} from './supabase/server';

export async function getAdminMachines(): Promise<SourcedMachine[]> {
  const supabase = await requireAdmin();
  const [git, result] = await Promise.all([
    getGitMachines(),
    supabase.from('content_items').select('type,slug,data,status,published_at').eq('type', 'machine')
  ]);
  if (result.error) throw new Error('Could not load dashboard content.');
  const storageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const stored = (result.data ?? []).flatMap((row) => {
    const machine = parseStoredMachine(row, storageUrl);
    return machine ? [{...machine, source: 'supabase' as const}] : [];
  });
  return [...git.map((machine) => ({...machine, source: 'git' as const})), ...stored]
    .sort((a, b) => a.slug.localeCompare(b.slug) || a.source.localeCompare(b.source));
}
