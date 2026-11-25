import { createBrowserClient as createSsrBrowserClient } from '@supabase/ssr';

// Supabase client for Client Components. Uses the officer's session cookie,
// so RLS and the SQL functions' own checks decide what it can do.
export function createBrowserClient() {
  return createSsrBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
