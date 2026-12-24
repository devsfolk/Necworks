import Link from 'next/link';
import {notFound} from 'next/navigation';
import {DocumentList} from '@/components/admin/DocumentList';
import {resolveCollection} from '@/lib/document-collections';
import {getAdminDocuments} from '@/lib/admin-documents';
import {requireAdmin} from '@/lib/supabase/server';

export default async function Page({params}: {params: Promise<{collection: string}>}) {
  await requireAdmin();
  const resolved = resolveCollection((await params).collection);
  if (!resolved) notFound();
  const items = await getAdminDocuments(resolved.type);
  return <main className="admin-dashboard page-container">
    <p><Link href="/admin">← Dashboard</Link></p>
    <header className="admin-dashboard__header">
      <h1 className="capitalize">{resolved.collection}</h1>
      <Link className="admin-button admin-button--primary" href={`/admin/${resolved.collection}/new`}>New content</Link>
    </header>
    <DocumentList {...resolved} items={items} />
  </main>;
}
