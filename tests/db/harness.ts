import { PGlite, type Transaction } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const migrationsDir = path.join(root, 'supabase/migrations');

// Fresh in-memory Postgres with the auth stub, every migration, and the
// grants Supabase gives these roles by default (RLS does the real gating).
export async function createDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(path.join(__dirname, 'auth-stub.sql'), 'utf8'));
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(path.join(migrationsDir, file), 'utf8'));
  }
  await db.exec(`
    grant usage on schema public to authenticated, anon;
    grant all on all tables in schema public to authenticated, anon;
    grant execute on all functions in schema public to authenticated, anon;
  `);
  return db;
}

// Run fn as a signed-in officer (email) or as an anonymous visitor (null),
// inside one transaction. Throws whatever the database throws.
export async function as<T>(
  db: PGlite,
  email: string | null,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    const claims = email ? JSON.stringify({ email, role: 'authenticated' }) : '';
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [claims]);
    await tx.exec(email ? 'set local role authenticated' : 'set local role anon');
    return fn(tx);
  });
}
