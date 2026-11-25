import type { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, test } from 'vitest';
import { as, createDb } from './harness';
import { seedTwoClubs } from './fixtures';

let db: PGlite;
beforeEach(async () => {
  db = await createDb();
  await seedTwoClubs(db);
});

const createClub = (email: string, name: string) =>
  as(db, email, async (tx) => (await tx.query<{ slug: string }>('select create_club($1) as slug', [name])).rows[0].slug);

describe('create_club', () => {
  test('app admin creates a club and becomes its advisor', async () => {
    expect(await createClub('admin@x.org', '  Math Club! ')).toBe('math-club');
    const { rows } = await db.query(
      `select c.name, o.email, o.role from clubs c join club_officers o on o.club_id = c.id where c.slug = 'math-club'`,
    );
    expect(rows).toEqual([{ name: 'Math Club!', email: 'admin@x.org', role: 'advisor' }]);
  });

  test('the new club shows up for its creator through RLS', async () => {
    await createClub('admin@x.org', 'Math Club');
    const rows = await as(db, 'admin@x.org', async (tx) =>
      (await tx.query(`select o.role from club_officers o join clubs c on c.id = o.club_id where c.slug = 'math-club'`)).rows,
    );
    expect(rows).toEqual([{ role: 'advisor' }]);
  });

  test('a taken slug gets a number', async () => {
    expect(await createClub('admin@x.org', 'Club A')).toBe('club-a-2');
    expect(await createClub('admin@x.org', 'club a')).toBe('club-a-3');
  });

  test('non-admins cannot create clubs', async () => {
    await expect(createClub('a@x.org', 'Sneaky Club')).rejects.toThrow('not_admin');
    await expect(createClub(null as unknown as string, 'Anon Club')).rejects.toThrow();
    const { rows } = await db.query(`select count(*)::int as n from clubs`);
    expect(rows).toEqual([{ n: 2 }]);
  });

  test('a name with no letters or digits is rejected', async () => {
    await expect(createClub('admin@x.org', ' !!! ')).rejects.toThrow('invalid_name');
  });
});
