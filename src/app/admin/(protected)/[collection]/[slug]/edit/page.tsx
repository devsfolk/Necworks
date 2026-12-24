import Link from 'next/link';
import {notFound} from 'next/navigation';
import {DocumentEditor} from '@/components/admin/DocumentEditor';
import {resolveCollection} from '@/lib/document-collections';
import {getAdminDocument} from '@/lib/admin-documents';
import {getPublishedMachines} from '@/lib/content';
import {documentVisible} from '@/lib/public-content.mjs';
import {requireAdmin} from '@/lib/supabase/server';

export default async function Page({params}: {params: Promise<{collection: string; slug: string}>}) {
  await requireAdmin();
  const {collection, slug} = await params;
  const resolved = resolveCollection(collection);
  if (!resolved) notFound();
  const item = await getAdminDocument(resolved.type, slug);
  if (!item) notFound();
  const machines = (await getPublishedMachines()).map(({slug, name_en}) => ({slug, name: name_en}));
  return <main className="admin-dashboard page-container">
    <p><Link href={`/admin/${collection}`}>← Content list</Link></p>
    <h1>Edit content</h1>
    <div className="admin-actions">
      <Link className="admin-button admin-button--outline" href={`/admin/${collection}/${slug}/preview`}>Preview</Link>
      {documentVisible(item) && <Link className="admin-button admin-button--outline" href={`/${resolved.type}/${slug}`}>View public page</Link>}
    </div>
    <DocumentEditor type={resolved.type} collection={resolved.collection} initial={item} machines={machines} />
  </main>;
}
