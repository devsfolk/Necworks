import Link from 'next/link';
import {notFound} from 'next/navigation';
import {DocumentEditor} from '@/components/admin/DocumentEditor';
import {resolveCollection} from '@/lib/document-collections';
import {getPublishedMachines} from '@/lib/content';
import {requireAdmin} from '@/lib/supabase/server';

export default async function Page({params}: {params: Promise<{collection: string}>}) {
  await requireAdmin();
  const resolved = resolveCollection((await params).collection);
  if (!resolved) notFound();
  const machines = (await getPublishedMachines()).map(({slug, name_en}) => ({slug, name: name_en}));
  return <main className="admin-dashboard page-container">
    <p><Link href={`/admin/${resolved.collection}`}>← Content list</Link></p>
    <h1>New content</h1>
    <DocumentEditor {...resolved} machines={machines} />
  </main>;
}
