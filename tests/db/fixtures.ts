import type { PGlite } from '@electric-sql/pglite';

export const CLUB_A = '00000000-0000-0000-0000-00000000000a';
export const CLUB_B = '00000000-0000-0000-0000-00000000000b';
export const MEETING_A = '00000000-0000-0000-0000-0000000000a1';
export const MEETING_B = '00000000-0000-0000-0000-0000000000b1';
export const STUDENT_S = '00000000-0000-0000-0000-000000000051';

// Two clubs, one advisor each, an app admin, and student S (member of B only)
// who checked in to B's meeting. Inserted as the superuser, bypassing RLS.
export async function seedTwoClubs(db: PGlite) {
  await db.exec(`
    insert into clubs (id, name, slug) values
      ('${CLUB_A}', 'Club A', 'club-a'), ('${CLUB_B}', 'Club B', 'club-b');
    insert into club_officers (club_id, email, role) values
      ('${CLUB_A}', 'a@x.org', 'advisor'), ('${CLUB_B}', 'b@x.org', 'advisor');
    insert into app_admins (email) values ('admin@x.org');
    insert into students (id, id_code, first_name, last_name, grade)
      values ('${STUDENT_S}', '12345', 'Maya', 'Chen', 10);
    insert into memberships (club_id, student_id) values ('${CLUB_B}', '${STUDENT_S}');
    insert into meetings (id, club_id, title) values
      ('${MEETING_A}', '${CLUB_A}', 'A meeting'), ('${MEETING_B}', '${CLUB_B}', 'B meeting');
    insert into checkins (meeting_id, student_id, method) values ('${MEETING_B}', '${STUDENT_S}', 'scan');
  `);
}
