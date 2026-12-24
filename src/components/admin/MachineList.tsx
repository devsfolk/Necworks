'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState, useTransition} from 'react';
import type {SourcedMachine} from '@/lib/content';
import {isMachineVisible} from '@/lib/machine-editor-helpers.mjs';
import {previewHref} from '@/lib/public-content.mjs';
import {deleteMachine, setMachineStatus} from '@/lib/admin-machine-actions';

export function MachineList({machines}: {machines: SourcedMachine[]}) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  function update(slug: string, status: 'draft' | 'published' | 'delete') {
    if (status === 'delete' && !window.confirm('Delete this dashboard machine and its uploaded media?')) return;
    setError('');
    startTransition(async () => {
      try {
        const result = status === 'delete' ? await deleteMachine(slug) : await setMachineStatus(slug, status);
        if (!result.ok) setError(result.error ?? 'The action failed.');
        router.refresh();
      } catch {
        setError('The action failed. Please try again.');
      }
    });
  }
  return (
    <>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {!machines.length ? <p>No machines yet.</p> : <ul className="admin-machine-list">
        {machines.map((machine) => (
          <li key={`${machine.source}-${machine.slug}`} className="admin-panel admin-machine-list__item">
            <div>
              <h2>{machine.name_en}</h2>
              <p>{machine.slug} · <span className="admin-badge">{machine.status === 'published' && !isMachineVisible(machine) ? 'Scheduled' : machine.status}</span></p>
              <p>{machine.source === 'git' ? 'From Git, read-only here' : 'Dashboard content'}</p>
            </div>
            <div className="admin-actions">
              <Link className="admin-button admin-button--outline" href={previewHref('machines', machine.slug, machine.source)}>Preview</Link>
              {isMachineVisible(machine) && <Link className="admin-button admin-button--outline" href={`/machines/${machine.slug}`}>View public page</Link>}
              {machine.source === 'supabase' && <>
              <Link className="admin-button admin-button--outline" href={`/admin/machines/${machine.slug}/edit`}>Edit</Link>
              <button className="admin-button admin-button--outline" disabled={pending} onClick={() => update(machine.slug, machine.status === 'draft' ? 'published' : 'draft')}>
                {machine.status === 'draft' ? 'Publish' : 'Unpublish'}
              </button>
              <button className="admin-button admin-button--outline" disabled={pending} onClick={() => update(machine.slug, 'delete')}>Delete</button>
              </>}
            </div>
          </li>
        ))}
      </ul>}
    </>
  );
}
