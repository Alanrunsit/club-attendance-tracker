import type { PGlite, Transaction } from '@electric-sql/pglite';
import { beforeEach, describe, expect, test } from 'vitest';
import { as, createDb } from './harness';
import { CLUB_A, CLUB_B, MEETING_A, MEETING_B, STUDENT_S, seedTwoClubs } from './fixtures';

let db: PGlite;
beforeEach(async () => {
  db = await createDb();
  await seedTwoClubs(db);
});

// Results are JSON shaped by each SQL function; tests read fields off them directly.
const rpc = async (tx: Transaction, sql: string, params: unknown[] = []) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (await tx.query<{ r: any }>(`select ${sql} as r`, params)).rows[0].r;

const scan = (email: string, meeting: string, code: string) =>
  as(db, email, (tx) => rpc(tx, 'check_in_by_code($1, $2)', [meeting, code]));

describe('check_in_by_code', () => {
  test('known code → checked_in, then already_checked_in', async () => {
    await db.exec(`delete from checkins`);
    const first = await scan('b@x.org', MEETING_B, '12345');
    const second = await scan('b@x.org', MEETING_B, '12345');
    expect(first).toEqual({ status: 'checked_in', student: { id: STUDENT_S, first_name: 'Maya', last_name: 'Chen' } });
    expect(second.status).toBe('already_checked_in');
    const { rows } = await db.query<{ method: string; recorded_by: string }>('select method, recorded_by from checkins');
    expect(rows).toEqual([{ method: 'scan', recorded_by: 'b@x.org' }]);
  });

  test('unknown code → unknown_code with null student', async () => {
    expect(await scan('b@x.org', MEETING_B, '99999')).toEqual({ status: 'unknown_code', student: null });
  });

  test('closed meeting → throws meeting_closed', async () => {
    await db.exec(`update meetings set closed_at = now() where id = '${MEETING_B}'`);
    await expect(scan('b@x.org', MEETING_B, '12345')).rejects.toThrow('meeting_closed');
  });

  test('officer of other club → throws not_officer', async () => {
    await expect(scan('a@x.org', MEETING_B, '12345')).rejects.toThrow('not_officer');
  });

  test('student of club B scanning at club A becomes an A member', async () => {
    const res = await scan('a@x.org', MEETING_A, '12345');
    expect(res.status).toBe('checked_in');
    const { rows } = await db.query(`select 1 from memberships where club_id = '${CLUB_A}' and student_id = '${STUDENT_S}'`);
    expect(rows).toHaveLength(1);
  });
});

describe('register_student', () => {
  const register = (code: string | null, first: string, last: string, grade: number | null, link: string | null = null) =>
    as(db, 'a@x.org', (tx) =>
      rpc(tx, 'register_student($1, $2, $3, $4, $5, $6)', [MEETING_A, code, first, last, grade, link]),
    );

  test('creates the student, makes them a member, and checks them in', async () => {
    const res = await register('55555', ' Leo ', 'Park', 9);
    expect(res.status).toBe('checked_in');
    expect(res.student.first_name).toBe('Leo');
    const { rows } = await db.query(`select s.id_code from students s join memberships m on m.student_id = s.id where m.club_id = '${CLUB_A}'`);
    expect(rows).toEqual([{ id_code: '55555' }]);
  });

  test('with link fills id_code on the name-only record (no new row)', async () => {
    const { rows } = await db.query<{ id: string }>(
      `insert into students (first_name, last_name) values ('Ana', 'Ruiz') returning id`,
    );
    const res = await register('77777', 'Ana', 'Ruiz', 11, rows[0].id);
    expect(res.student.id).toBe(rows[0].id);
    const all = await db.query(`select id_code from students where name_key = 'ana ruiz'`);
    expect(all.rows).toEqual([{ id_code: '77777' }]);
  });

  test('with an existing code checks in that student, no duplicate', async () => {
    const res = await register('12345', 'Someone', 'Else', 9);
    expect(res.student.id).toBe(STUDENT_S);
    const { rows } = await db.query(`select count(*)::int as n from students`);
    expect(rows).toEqual([{ n: 1 }]);
  });

  test('with null code → method name', async () => {
    await register(null, 'Guest', 'Person', null);
    const { rows } = await db.query(`select method from checkins where meeting_id = '${MEETING_A}'`);
    expect(rows).toEqual([{ method: 'name' }]);
  });
});

describe('check_in_student', () => {
  test('name check-in on an open meeting is tagged name', async () => {
    const res = await as(db, 'b@x.org', async (tx) => {
      await tx.query('delete from checkins');
      return rpc(tx, `check_in_student($1, $2, 'name')`, [MEETING_B, STUDENT_S]);
    });
    expect(res.status).toBe('checked_in');
  });

  test('manual add still works after the meeting is closed', async () => {
    await db.exec(`update meetings set closed_at = now() where id = '${MEETING_A}'`);
    const res = await as(db, 'a@x.org', (tx) => rpc(tx, `check_in_student($1, $2, 'manual')`, [MEETING_A, STUDENT_S]));
    expect(res.status).toBe('checked_in');
  });

  test('name check-in on a closed meeting → meeting_closed', async () => {
    await db.exec(`update meetings set closed_at = now() where id = '${MEETING_A}'`);
    await expect(
      as(db, 'a@x.org', (tx) => rpc(tx, `check_in_student($1, $2, 'name')`, [MEETING_A, STUDENT_S])),
    ).rejects.toThrow('meeting_closed');
  });

  test('scan is not an allowed method here', async () => {
    await expect(
      as(db, 'a@x.org', (tx) => rpc(tx, `check_in_student($1, $2, 'scan')`, [MEETING_A, STUDENT_S])),
    ).rejects.toThrow('invalid_method');
  });
});

describe('find_name_matches', () => {
  test('matches "  maya   CHEN " among club members', async () => {
    const { rows } = await as(db, 'b@x.org', (tx) =>
      tx.query(`select * from find_name_matches($1, '  maya ', ' CHEN ')`, [MEETING_B]),
    );
    expect(rows).toEqual([
      { student_id: STUDENT_S, first_name: 'Maya', last_name: 'Chen', grade: 10, has_id: true, is_member: true },
    ]);
  });

  test('does not reveal another club member who has an ID', async () => {
    const { rows } = await as(db, 'a@x.org', (tx) => tx.query(`select * from find_name_matches($1, 'Maya', 'Chen')`, [MEETING_A]));
    expect(rows).toHaveLength(0);
  });

  test('finds a name-only record from anywhere so it can be linked', async () => {
    await db.exec(`insert into students (first_name, last_name) values ('Ana', 'Ruiz')`);
    const { rows } = await as(db, 'a@x.org', (tx) => tx.query(`select has_id, is_member from find_name_matches($1, 'ana', 'ruiz')`, [MEETING_A]));
    expect(rows).toEqual([{ has_id: false, is_member: false }]);
  });

  test('not_officer for another club meeting', async () => {
    await expect(
      as(db, 'a@x.org', (tx) => tx.query(`select * from find_name_matches($1, 'Maya', 'Chen')`, [MEETING_B])),
    ).rejects.toThrow('not_officer');
  });
});

describe('meetings', () => {
  test('start_meeting closes the open meeting for the same club only', async () => {
    const id = await as(db, 'a@x.org', (tx) => rpc(tx, `start_meeting($1, 'Weekly', 'meeting')`, [CLUB_A]));
    const { rows } = await db.query<{ id: string; open: boolean }>(
      `select id, closed_at is null as open from meetings order by id`,
    );
    const open = Object.fromEntries(rows.map((r) => [r.id, r.open]));
    expect(open[MEETING_A]).toBe(false);
    expect(open[MEETING_B]).toBe(true);
    expect(open[id]).toBe(true);
  });

  test('start_meeting by a non-officer → not_officer', async () => {
    await expect(as(db, 'a@x.org', (tx) => rpc(tx, `start_meeting($1, 'X', 'meeting')`, [CLUB_B]))).rejects.toThrow('not_officer');
  });

  test('end_meeting closes it and releases kiosk locks on it', async () => {
    await db.exec(`insert into kiosk_locks (email, meeting_id) values ('a@x.org', '${MEETING_A}')`);
    await as(db, 'a@x.org', (tx) => rpc(tx, 'end_meeting($1)', [MEETING_A]));
    const m = await db.query(`select closed_at is not null as closed from meetings where id = '${MEETING_A}'`);
    const l = await db.query(`select * from kiosk_locks`);
    expect(m.rows).toEqual([{ closed: true }]);
    expect(l.rows).toHaveLength(0);
  });
});
