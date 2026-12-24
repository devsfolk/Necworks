import Link from 'next/link';
import {notFound} from 'next/navigation';
import {DocumentDetail} from '@/components/PublicDocument';
import {resolveCollection} from '@/lib/document-collections';
import {getAdminDocument} from '@/lib/admin-documents';
import {requireAdmin} from '@/lib/supabase/server';

export default async function Page({params, searchParams}: {
  params: Promise<{collection: string; slug: string}>; searchParams: Promise<{source?: string}>
}) {
  await requireAdmin();
  const {collection, slug} = await params;
  const resolved = resolveCollection(collection);
  if (!resolved) notFound();
  const source = (await searchParams).source === 'git' ? 'git' : 'supabase';
  const item = await getAdminDocument(resolved.type, slug, source);
  if (!item) notFound();
  return <>
    <div className="admin-preview-bar"><strong>Preview, not public</strong><Link href={`/admin/${collection}`}>Back to list</Link></div>
    <DocumentDetail type={resolved.type} item={item} locale="en" />
  </>;
}
