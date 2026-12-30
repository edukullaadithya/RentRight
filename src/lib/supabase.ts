import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  || import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.');
}

export const supabase = createClient(url, anonKey, {
  auth: { detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
});

export const supabaseUrl: string = url;
export const supabaseAnonKey: string = anonKey;

const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)$/i;

/**
 * Public URL that links in auth emails point back to.
 * Emails are often opened on another device (a phone) or after the dev server has stopped,
 * so a link to localhost shows "This site can't be reached". When the app runs locally
 * we send people to VITE_SITE_URL (the deployed site) instead.
 */
export function siteUrl(): string {
  const configured = String(import.meta.env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '');
  if (typeof window === 'undefined') return configured;
  const here = window.location.origin;
  if (LOCAL_HOST.test(window.location.hostname) && configured) return configured;
  return here;
}

/** Absolute redirect URL for Supabase email links and OAuth. */
export function authRedirect(path: string): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}
