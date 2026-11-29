import { PGlite, type Transaction } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const migrationsDir = path.join(root, 'supabase/migrations');

// Fresh in-memory Postgres with the auth stub and every migration. Grants are
// set up the way Supabase does it, as default privileges before the
// migrations run, so a revoke inside a migration sticks like it does live.
export async function createDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(path.join(__dirname, 'auth-stub.sql'), 'utf8'));
  await db.exec(`
    grant usage on schema public to authenticated, anon;
    alter default privileges in schema public grant all on tables to authenticated, anon;
    alter default privileges in schema public grant execute on functions to authenticated, anon;
  `);
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(path.join(migrationsDir, file), 'utf8'));
  }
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
