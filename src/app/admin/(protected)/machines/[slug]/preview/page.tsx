import Link from 'next/link';
import {notFound} from 'next/navigation';
import {MachineDetail} from '@/components/MachineDetail';
import {getAdminMachines} from '@/lib/admin-machines';

export default async function MachinePreview({params, searchParams}: {
  params: Promise<{slug: string}>; searchParams: Promise<{source?: string}>
}) {
  const {slug} = await params;
  const {source} = await searchParams;
  const machines = await getAdminMachines();
  const machine = machines.find((item) => item.slug === slug && item.source === (source === 'git' ? 'git' : 'supabase')) ??
    machines.find((item) => item.slug === slug);
  if (!machine) notFound();
  return <>
    <div className="admin-preview-bar">
      <strong>Preview, not public</strong>
      <Link href="/admin/machines">Back to machines</Link>
    </div>
    <MachineDetail machine={machine} locale="en" preview />
  </>;
}
