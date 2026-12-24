'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState, useTransition} from 'react';
import type {DocumentType, SourcedDocument} from '@/lib/public-documents';
import {documentTitle} from '@/lib/document-title';
import {documentVisible} from '@/lib/public-content.mjs';
import {deleteDocument, setDocumentStatus} from '@/lib/admin-document-actions';

export function DocumentList({type, collection, items}: {type: DocumentType; collection: string; items: SourcedDocument[]}) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  function update(item: SourcedDocument, remove = false) {
    if (remove && !window.confirm('Delete this content and its uploaded photos?')) return;
    setError('');
    startTransition(async () => {
      try {
        const result = remove ? await deleteDocument(type, item.slug) :
          await setDocumentStatus(type, item.slug, item.status === 'draft' ? 'published' : 'draft');
        if (!result.ok) setError(result.error ?? 'The action failed.');
        router.refresh();
      } catch { setError('The action failed. Please try again.'); }
    });
  }
  return <>
    {error && <p role="alert" className="admin-error">{error}</p>}
    {!items.length ? <p>No content yet.</p> : <ul className="admin-machine-list">{items.map((item) =>
      <li className="admin-panel admin-machine-list__item" key={item.source + '-' + item.slug}>
        <div><h2>{documentTitle(item).en}</h2><p>{item.slug} · <span className="admin-badge">
          {item.status === 'published' && !documentVisible(item) ? 'Scheduled' : item.status}
        </span></p><p>{item.source === 'git' ? 'From Git, read-only here' : 'Dashboard content'}</p></div>
        <div className="admin-actions">
          <Link className="admin-button admin-button--outline" href={`/admin/${collection}/${item.slug}/preview${item.source === 'git' ? '?source=git' : ''}`}>Preview</Link>
          {item.source === 'supabase' && <>
            <Link className="admin-button admin-button--outline" href={`/admin/${collection}/${item.slug}/edit`}>Edit</Link>
            <button className="admin-button admin-button--outline" disabled={pending} onClick={() => update(item)}>{item.status === 'draft' ? 'Publish' : 'Unpublish'}</button>
            <button className="admin-button admin-button--outline" disabled={pending} onClick={() => update(item, true)}>Delete</button>
          </>}
        </div>
      </li>)}</ul>}
  </>;
}
