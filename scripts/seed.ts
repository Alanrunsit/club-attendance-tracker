// npm run seed: idempotent bootstrap for a fresh database.
// Creates Code Club and makes SEED_ADMIN_EMAIL an app admin and its advisor.
//
// npm run seed -- --demo: also fills Code Club with fake history for the demo
// video (scripts/demo-data.ts). Safe to re-run: it deletes and recreates only
// demo rows (students with codes 900xx, meetings opened by "demo-seed").
import { adminClient, ensureClub, must, requireEnv } from './admin';
import { buildDemoData } from './demo-data';

const DEMO_MARKER = 'demo-seed';

async function seedDemo(clubId: string) {
  const db = adminClient();
  const demo = buildDemoData(new Date());

  must(await db.from('meetings').delete().eq('club_id', clubId).eq('opened_by', DEMO_MARKER), 'clear demo meetings');
  must(await db.from('students').delete().like('id_code', '900%'), 'clear demo students');

  const students = must<{ id: string; id_code: string }[]>(
    await db
      .from('students')
      .insert(demo.students.map(({ id_code, first_name, last_name, grade }) => ({ id_code, first_name, last_name, grade })))
      .select('id, id_code'),
    'demo students',
  );
  const studentId = new Map(demo.students.map((s) => [s.key, students.find((r) => r.id_code === s.id_code)!.id]));
  must(
    await db
      .from('memberships')
      .insert(demo.students.map((s) => ({ club_id: clubId, student_id: studentId.get(s.key)!, joined_at: s.joined_at }))),
    'demo memberships',
  );

  const meetingId = new Map<string, string>();
  for (const m of demo.meetings) {
    const row = must<{ id: string }>(
      await db
        .from('meetings')
        .insert({ club_id: clubId, title: m.title, kind: m.kind, opened_at: m.opened_at, closed_at: m.closed_at, opened_by: DEMO_MARKER })
        .select('id')
        .single(),
      `demo meeting ${m.title}`,
    );
    meetingId.set(m.id, row.id);
  }

  must(
    await db.from('checkins').insert(
      demo.checkins.map((c) => ({
        meeting_id: meetingId.get(c.meeting_key)!,
        student_id: studentId.get(c.student_key)!,
        method: c.method,
        checked_in_at: c.checked_in_at,
        recorded_by: DEMO_MARKER,
      })),
    ),
    'demo check-ins',
  );
  console.log(`Demo data: ${demo.students.length} students, ${demo.meetings.length} meetings, ${demo.checkins.length} check-ins.`);
}

async function main() {
  const db = adminClient();
  const adminEmail = requireEnv('SEED_ADMIN_EMAIL').toLowerCase();

  const club = await ensureClub('Code Club', 'code-club');
  must(await db.from('app_admins').upsert({ email: adminEmail }), 'app admin');
  must(
    await db
      .from('club_officers')
      .upsert({ club_id: club.id, email: adminEmail, role: 'advisor' }, { onConflict: 'club_id,email' }),
    'advisor',
  );
  console.log(`Seeded Code Club (code-club) with advisor ${adminEmail}.`);

  if (process.argv.includes('--demo')) await seedDemo(club.id);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
