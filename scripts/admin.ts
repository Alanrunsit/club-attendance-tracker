// Service-role Supabase client for scripts/ and e2e tests ONLY. It bypasses
// row-level security, so it must never be imported from src/.
import { config } from 'dotenv';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

config({ path: '.env.local', quiet: true });

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env.local and fill it in.`);
  return value;
}

let client: SupabaseClient | undefined;

export function adminClient(): SupabaseClient {
  client ??= createClient(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

// Throws on a Supabase error so scripts fail loudly instead of half-seeding.
export function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as NonNullable<T>;
}

// Creates the club if its slug is new, otherwise returns the existing one.
export async function ensureClub(name: string, slug: string): Promise<{ id: string }> {
  const db = adminClient();
  return must(
    await db.from('clubs').upsert({ name, slug }, { onConflict: 'slug' }).select('id').single(),
    `club ${slug}`,
  );
}
