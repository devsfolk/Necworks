import Link from 'next/link';
import {MachineList} from '@/components/admin/MachineList';
import {getAdminMachines} from '@/lib/admin-machines';

export default async function AdminMachinesPage() {
  const machines = await getAdminMachines();
  return <main className="admin-dashboard page-container">
    <p><Link href="/admin">← Dashboard</Link></p>
    <header className="admin-dashboard__header">
      <h1>Machines</h1>
      <Link className="admin-button admin-button--primary" href="/admin/machines/new">New machine</Link>
    </header>
    <MachineList machines={machines} />
  </main>;
}
