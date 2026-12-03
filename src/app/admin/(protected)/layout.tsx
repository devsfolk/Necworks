import {requireAdmin} from '@/lib/supabase/server';

export default async function ProtectedAdminLayout({children}: Readonly<{children: React.ReactNode}>) {
  await requireAdmin();
  return children;
}
