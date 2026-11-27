import type { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, test } from 'vitest';
import { as, createDb } from './harness';
import { CLUB_A, STUDENT_S, seedTwoClubs } from './fixtures';

let db: PGlite;
beforeEach(async () => {
  db = await createDb();
  await seedTwoClubs(db);
});

// Results are JSON shaped by each SQL function; tests read fields off them directly.
const importRoster = (email: string, rows: object[]) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  as(db, email, async (tx) => (await tx.query<{ r: any }>('select import_roster($1, $2) as r', [CLUB_A, JSON.stringify(rows)])).rows[0].r);

describe('import_roster', () => {
  test('updates an existing student by id_code instead of duplicating', async () => {
    const res = await importRoster('a@x.org', [{ first_name: 'Maya', last_name: 'Chen-Lee', id_code: '12345', grade: 11 }]);
    expect(res).toEqual({ created: 0, updated: 1 });
    const { rows } = await db.query(`select id, last_name, grade from students`);
    expect(rows).toEqual([{ id: STUDENT_S, last_name: 'Chen-Lee', grade: 11 }]);
  });

  test('creates new students and makes everyone a member of the club', async () => {
    const res = await importRoster('a@x.org', [
      { first_name: 'Maya', last_name: 'Chen', id_code: '12345', grade: 10 },
      { first_name: 'Leo', last_name: 'Park', id_code: '555', grade: null },
    ]);
    expect(res).toEqual({ created: 1, updated: 1 });
    const { rows } = await db.query(`select count(*)::int as n from memberships where club_id = '${CLUB_A}'`);
    expect(rows).toEqual([{ n: 2 }]);
  });

  test('by a non-officer → not_officer', async () => {
    await expect(importRoster('b@x.org', [{ first_name: 'X', last_name: 'Y', id_code: '1', grade: null }])).rejects.toThrow('not_officer');
  });
});
