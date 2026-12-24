import {createServerClient, type SetAllCookies} from '@supabase/ssr';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {serverRealtime} from './transport.mjs';

export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    realtime: serverRealtime,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
        try {
          cookiesToSet.forEach(({name, value, options}) => cookieStore.set(name, value, options));
        } catch {
          // Server components cannot write cookies; route handlers can.
        }
      }
    }
  });
}

export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect('/admin/login');

  const {data: {user}, error: userError} = await supabase.auth.getUser();
  if (userError || !user) redirect('/admin/login');

  const {data: isAdmin, error: adminError} = await supabase.rpc('is_admin');
  if (adminError || isAdmin !== true) redirect('/admin/login');
  return supabase;
}
