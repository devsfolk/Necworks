import Link from 'next/link';
import {notFound} from 'next/navigation';
import {MachineEditor} from '@/components/admin/MachineEditor';
import {getAdminMachines} from '@/lib/admin-machines';

export default async function EditMachinePage({params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params;
  const machines = await getAdminMachines();
  const machine = machines.find((item) => item.source === 'supabase' && item.slug === slug);
  if (!machine) notFound();
  return <main className="admin-dashboard page-container">
    <p><Link href="/admin/machines">← Machines</Link></p>
    <h1>Edit machine</h1>
    <MachineEditor initial={machine} />
  </main>;
}
