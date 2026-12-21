import Link from 'next/link';
import {MachineEditor} from '@/components/admin/MachineEditor';
import {requireAdmin} from '@/lib/supabase/server';

export default async function NewMachinePage() {
  await requireAdmin();
  return <main className="admin-dashboard page-container">
    <p><Link href="/admin/machines">← Machines</Link></p>
    <h1>New machine</h1>
    <MachineEditor />
  </main>;
}
