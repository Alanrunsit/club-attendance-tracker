import type { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, test } from 'vitest';
import { as, createDb } from './harness';
import { CLUB_A, MEETING_A, seedTwoClubs } from './fixtures';

let db: PGlite;
beforeEach(async () => {
  db = await createDb();
  await seedTwoClubs(db);
});

describe('signed-out visitors', () => {
  const calls: [string, string][] = [
    ['check_in_by_code', `select check_in_by_code('${MEETING_A}', '12345')`],
    ['check_in_student', `select check_in_student('${MEETING_A}', gen_random_uuid(), 'manual')`],
    ['register_student', `select register_student('${MEETING_A}', '1', 'A', 'B', 9, null)`],
    ['find_name_matches', `select * from find_name_matches('${MEETING_A}', 'Maya', 'Chen')`],
    ['start_meeting', `select start_meeting('${CLUB_A}', 'x', 'meeting')`],
    ['end_meeting', `select end_meeting('${MEETING_A}')`],
    ['import_roster', `select import_roster('${CLUB_A}', '[]'::jsonb)`],
    ['create_club', `select create_club('Math Club')`],
  ];

  test.each(calls)('cannot call %s at all', async (_name, sql) => {
    await expect(as(db, null, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
  });

  test('still see nothing (not an error) when reading tables', async () => {
    const clubs = await as(db, null, (tx) => tx.query('select * from clubs'));
    expect(clubs.rows).toHaveLength(0);
  });
});

test('current_email() has a fixed search_path', async () => {
  const { rows } = await db.query<{ proconfig: string[] | null }>(
    `select proconfig from pg_proc where proname = 'current_email'`,
  );
  expect(rows[0].proconfig).toContain('search_path=""');
});

test('foreign keys used in lookups are indexed', async () => {
  const { rows } = await db.query<{ indexname: string }>(
    `select indexname from pg_indexes where indexname in ('memberships_student_idx', 'kiosk_locks_meeting_idx')`,
  );
  expect(rows.map((r) => r.indexname).sort()).toEqual(['kiosk_locks_meeting_idx', 'memberships_student_idx']);
});
