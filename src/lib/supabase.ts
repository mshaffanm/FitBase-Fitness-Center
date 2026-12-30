import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient | null> | null = null;

async function resolvePublicCredentials(): Promise<{ url: string; anonKey: string } | null> {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envAnon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

  if (envUrl && envAnon && !envUrl.includes('your-project.supabase.co')) {
    return { url: envUrl, anonKey: envAnon };
  }

  try {
    const res = await fetch('/api/public/config');
    if (!res.ok) return null;
    const json = (await res.json()) as {
      supabaseUrl?: string | null;
      supabaseAnonKey?: string | null;
    };
    if (json.supabaseUrl && json.supabaseAnonKey) {
      return { url: json.supabaseUrl, anonKey: json.supabaseAnonKey };
    }
  } catch {
    // Non-fatal if server config is unavailable
  }

  return null;
}

export async function getBrowserSupabaseClient(): Promise<SupabaseClient | null> {
  if (browserClient) return browserClient;
  if (!initPromise) {
    initPromise = (async () => {
      const creds = await resolvePublicCredentials();
      if (!creds) return null;
      browserClient = createClient(creds.url, creds.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      return browserClient;
    })();
  }
  return initPromise;
}

export async function signInWithGoogleOAuth(): Promise<void> {
  const client = await getBrowserSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase Auth is not configured yet. Verify SUPABASE_URL and SUPABASE_ANON_KEY on the server.'
    );
  }

  const redirectTo = window.location.origin;
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    throw new Error(
      error.message.includes('provider')
        ? 'Google Sign-In is not enabled yet in Supabase. Go to Supabase Dashboard → Authentication → Providers → Google and enable it.'
        : error.message
    );
  }
}

export async function getActiveBrowserSession(): Promise<Session | null> {
  try {
    const client = await getBrowserSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    return data.session;
  } catch {
    return null;
  }
}

export async function syncBrowserSession(
  accessToken?: string | null,
  refreshToken?: string | null
): Promise<void> {
  if (!accessToken || !refreshToken) return;
  try {
    const client = await getBrowserSupabaseClient();
    if (client) {
      await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
    }
  } catch {
    // Best-effort browser session sync
  }
}

export async function clearBrowserSession(): Promise<void> {
  try {
    const client = await getBrowserSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
  } catch {
    // Best-effort browser signout
  }
}
