import {getGitMachines, type MachineContent, type SourcedMachine} from './content';
import {validateStoredMachine} from './machine-content.mjs';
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
    const parsed = validateStoredMachine(row, storageUrl, true);
    const publicResult = validateStoredMachine(row, storageUrl);
    return parsed?.success && parsed.data ? [{...parsed.data as MachineContent, source: 'supabase' as const,
      visibilityPaths: publicResult?.success ? [] : publicResult?.paths ?? ['record']}] : [];
  });
  return [...git.map((machine) => ({...machine, source: 'git' as const})), ...stored]
    .sort((a, b) => a.slug.localeCompare(b.slug) || a.source.localeCompare(b.source));
}

export async function getAdminMachine(slug: string, source: 'git' | 'supabase' = 'supabase') {
  const client = await requireAdmin();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  if (source === 'git') return (await getGitMachines()).find((item) => item.slug === slug) ?? null;
  const {data, error} = await client.from('content_items').select('type,slug,data,status,published_at')
    .eq('type', 'machine').eq('slug', slug).maybeSingle();
  if (error) return null;
  const parsed = validateStoredMachine(data, process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '', true);
  return parsed?.success && parsed.data ? parsed.data as MachineContent : null;
}
