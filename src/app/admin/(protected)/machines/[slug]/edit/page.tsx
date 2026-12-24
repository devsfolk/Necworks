import Link from 'next/link';
import {notFound} from 'next/navigation';
import {MachineEditor} from '@/components/admin/MachineEditor';
import {getAdminMachines} from '@/lib/admin-machines';
import {isMachineVisible} from '@/lib/machine-editor-helpers.mjs';
import {previewHref} from '@/lib/public-content.mjs';
import {VisibilityCheck} from '@/components/admin/VisibilityCheck';

export default async function EditMachinePage({params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params;
  const machines = await getAdminMachines();
  const machine = machines.find((item) => item.source === 'supabase' && item.slug === slug);
  if (!machine) notFound();
  return <main className="admin-dashboard page-container">
    <p><Link href="/admin/machines">← Machines</Link></p>
    <h1>Edit machine</h1>
    <div className="admin-actions">
      <Link className="admin-button admin-button--outline" href={previewHref('machines', machine.slug)}>Preview</Link>
      {isMachineVisible(machine) && <Link className="admin-button admin-button--outline" href={`/machines/${slug}`}>View public page</Link>}
    </div>
    <VisibilityCheck item={machine} paths={machine.visibilityPaths} />
    <MachineEditor initial={machine} />
  </main>;
}
