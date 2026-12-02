import {createClient, type SupabaseClient} from '@supabase/supabase-js';

let publicClient: SupabaseClient | null | undefined;

export function getPublicSupabaseClient(): SupabaseClient | null {
  if (publicClient !== undefined) return publicClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  publicClient = url && anonKey ? createClient(url, anonKey) : null;
  return publicClient;
}
