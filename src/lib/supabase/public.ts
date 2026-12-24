import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {serverRealtime} from './transport.mjs';

let publicClient: SupabaseClient | null | undefined;

export function getPublicSupabaseClient(): SupabaseClient | null {
  if (publicClient !== undefined) return publicClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  publicClient = url && anonKey ? createClient(url, anonKey, {
    realtime: serverRealtime,
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global: {fetch: (input, init) => {
      const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
      if (method !== 'GET') return fetch(input, init);
      return fetch(input, {...init, cache: 'force-cache', next: {revalidate: 300, tags: ['public-content']}});
    }}
  }) : null;
  return publicClient;
}
