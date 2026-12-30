import 'dotenv/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export class SupabaseConfigError extends Error {
  constructor(
    message = 'Supabase is not configured. Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in environment variables.'
  ) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

let cachedAdmin: SupabaseClient | null = null;
let cachedAnon: SupabaseClient | null = null;

function readEnv(name: string): string {
  return (process.env[name] || '').trim().replace(/^['"]|['"]$/g, '');
}

function resolveSupabaseUrl(): string {
  return readEnv('SUPABASE_URL') || readEnv('VITE_SUPABASE_URL');
}

function resolveAnonKey(): string {
  return readEnv('SUPABASE_ANON_KEY') || readEnv('VITE_SUPABASE_ANON_KEY');
}

function resolveServiceRoleKey(): string {
  return readEnv('SUPABASE_SERVICE_ROLE_KEY');
}

export function isSupabaseConfigured(): boolean {
  const url = resolveSupabaseUrl();
  const serviceKey = resolveServiceRoleKey();
  const anonKey = resolveAnonKey();
  return Boolean(
    url &&
      /^https?:\/\//.test(url) &&
      serviceKey &&
      anonKey &&
      !url.includes('your-project.supabase.co')
  );
}

export function getSupabasePublicConfig(): {
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
} {
  const url = resolveSupabaseUrl();
  const anonKey = resolveAnonKey();
  if (!url || !anonKey || url.includes('your-project.supabase.co')) {
    return { supabaseUrl: null, supabaseAnonKey: null };
  }
  return { supabaseUrl: url, supabaseAnonKey: anonKey };
}

export function getSupabaseAdmin(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new SupabaseConfigError();
  }
  if (!cachedAdmin) {
    cachedAdmin = createClient(resolveSupabaseUrl(), resolveServiceRoleKey(), {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAdmin;
}

export function getSupabaseAnon(): SupabaseClient {
  const url = resolveSupabaseUrl();
  const anonKey = resolveAnonKey();
  if (!url || !anonKey || url.includes('your-project.supabase.co')) {
    throw new SupabaseConfigError();
  }
  if (!cachedAnon) {
    cachedAnon = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAnon;
}
