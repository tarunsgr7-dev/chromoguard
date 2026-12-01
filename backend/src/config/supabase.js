import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

let supabaseAdmin = null;

/**
 * Returns true when real Supabase credentials (non-placeholder) are configured.
 */
export function isSupabaseConfigured() {
  const url = (env.supabaseUrl || '').trim();
  const key = (env.supabaseServiceRoleKey || env.supabaseAnonKey || '').trim();

  if (!url || !key) return false;
  if (url.includes('your-project-ref')) return false;
  if (key.includes('your-supabase-')) return false;

  return true;
}

/**
 * Returns a singleton Supabase client configured for server-side Auth verification and Storage.
 */
export function getSupabaseClient() {
  if (!supabaseAdmin) {
    const key = env.supabaseServiceRoleKey || env.supabaseAnonKey;
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase URL and API key must be configured.');
    }
    supabaseAdmin = createClient(env.supabaseUrl, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return supabaseAdmin;
}
