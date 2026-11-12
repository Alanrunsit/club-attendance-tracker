import type { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, test } from 'vitest';
import { as, createDb } from './harness';
import { CLUB_B, MEETING_B, STUDENT_S, seedTwoClubs } from './fixtures';

let db: PGlite;
beforeEach(async () => {
  db = await createDb();
  await seedTwoClubs(db);
});

describe('row-level security', () => {
  test('officer of A cannot see B students or meetings', async () => {
    const students = await as(db, 'a@x.org', (tx) => tx.query('select * from students'));
    const meetings = await as(db, 'a@x.org', (tx) => tx.query(`select * from meetings where id = '${MEETING_B}'`));
    expect(students.rows).toHaveLength(0);
    expect(meetings.rows).toHaveLength(0);
  });

  test('officer of B sees their own member', async () => {
    const students = await as(db, 'b@x.org', (tx) => tx.query('select id from students'));
    expect(students.rows).toEqual([{ id: STUDENT_S }]);
  });

  test('non-officer sees no clubs', async () => {
    const clubs = await as(db, 'stranger@x.org', (tx) => tx.query('select * from clubs'));
    expect(clubs.rows).toHaveLength(0);
  });

  test('anonymous visitor sees no students', async () => {
    const students = await as(db, null, (tx) => tx.query('select * from students'));
    expect(students.rows).toHaveLength(0);
  });

  test('non-admin cannot create a club', async () => {
    await expect(
      as(db, 'a@x.org', (tx) => tx.query(`insert into clubs (name, slug) values ('Math Club', 'math-club')`)),
    ).rejects.toThrow(/row-level security/);
  });

  test('app admin can create a club', async () => {
    await as(db, 'admin@x.org', (tx) => tx.query(`insert into clubs (name, slug) values ('Math Club', 'math-club')`));
    const { rows } = await db.query(`select slug from clubs where slug = 'math-club'`);
    expect(rows).toHaveLength(1);
  });

  test('officer cannot insert checkins directly', async () => {
    await expect(
      as(db, 'b@x.org', (tx) =>
        tx.query(`insert into checkins (meeting_id, student_id, method) values ('${MEETING_B}', '${STUDENT_S}', 'manual')`),
      ),
    ).rejects.toThrow();
  });

  test('officer of A cannot delete B checkins', async () => {
    const res = await as(db, 'a@x.org', (tx) => tx.query('delete from checkins'));
    expect(res.affectedRows).toBe(0);
    const { rows } = await db.query('select count(*)::int as n from checkins');
    expect(rows).toEqual([{ n: 1 }]);
  });

  test('officer cannot lock the kiosk to another club meeting', async () => {
    await expect(
      as(db, 'a@x.org', (tx) => tx.query(`insert into kiosk_locks (email, meeting_id) values ('a@x.org', '${MEETING_B}')`)),
    ).rejects.toThrow(/row-level security/);
  });

  test('officer of A cannot add officers to B', async () => {
    await expect(
      as(db, 'a@x.org', (tx) =>
        tx.query(`insert into club_officers (club_id, email, role) values ('${CLUB_B}', 'evil@x.org', 'officer')`),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});
