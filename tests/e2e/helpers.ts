import type { Page } from '@playwright/test';
import { adminClient, ensureClub, must } from '../../scripts/admin';
import { hashPin } from '../../src/lib/pin';

// Made-up people only. Every e2e email lives under example.com.
export const E2E = {
  slug: 'e2e-club',
  name: 'E2E Club',
  pin: '1234',
  advisor: 'e2e-advisor@example.com',
  officer: 'e2e-officer@example.com',
  admin: 'e2e-admin@example.com',
  stranger: 'e2e-stranger@example.com',
  maya: { code: 'E2E0001', first: 'Maya', last: 'Chen', grade: 10 },
  jordan: { code: 'E2E0002', first: 'Jordan', last: 'Rivera', grade: 11 },
} as const;

// Clubs the e2e suite creates and may leave behind.
const E2E_SLUGS = [E2E.slug, 'math-club'];
const E2E_EMAILS = [E2E.advisor, E2E.officer, E2E.admin, E2E.stranger, 'e2e-new-officer@example.com'];

// Signs the browser in as `email` without sending mail: the service role makes
// a magic-link token and the app's callback verifies it, like a real link.
export async function loginAs(page: Page, email: string) {
  const db = adminClient();
  await db.auth.admin.createUser({ email, email_confirm: true }); // already exists → ignored
  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
  if (error || !data.properties) throw new Error(`link for ${email}: ${error?.message}`);
  await page.goto(`/auth/callback?type=email&token_hash=${encodeURIComponent(data.properties.hashed_token)}`);
}

// Wipes everything the suite touched and rebuilds E2E Club: advisor + officer,
// PIN 1234, and two members (Maya Chen, Jordan Rivera) with ID codes.
export async function resetE2E(opts: { pin?: boolean } = {}): Promise<{ clubId: string }> {
  const db = adminClient();

  const clubs = must(await db.from('clubs').select('id').in('slug', E2E_SLUGS), 'find e2e clubs');
  const clubIds = clubs.map((c) => c.id);
  const members = clubIds.length
    ? must(await db.from('memberships').select('student_id').in('club_id', clubIds), 'e2e members')
    : [];
  const studentIds = [...new Set(members.map((m) => m.student_id))];

  must(await db.from('kiosk_locks').delete().in('email', E2E_EMAILS), 'clear locks');
  must(await db.from('club_officers').delete().in('email', E2E_EMAILS), 'clear officer rows');
  if (clubIds.length) must(await db.from('clubs').delete().in('id', clubIds), 'delete e2e clubs');
  must(await db.from('students').delete().like('id_code', 'E2E%'), 'delete e2e students');
  if (studentIds.length) {
    // Students the suite created (e.g. registered at the kiosk) who now belong to no club.
    const still = must(await db.from('memberships').select('student_id').in('student_id', studentIds), 'orphans');
    const keep = new Set(still.map((m) => m.student_id));
    const orphans = studentIds.filter((id) => !keep.has(id));
    if (orphans.length) must(await db.from('students').delete().in('id', orphans), 'delete orphans');
  }

  await ensureClub('Code Club', 'code-club');
  const pinHash = opts.pin === false ? null : await hashPin(E2E.pin);
  const club = must<{ id: string }>(
    await db
      .from('clubs')
      .insert({ name: E2E.name, slug: E2E.slug, kiosk_pin_hash: pinHash })
      .select('id')
      .single(),
    'create e2e club',
  );
  must(
    await db.from('club_officers').insert([
      { club_id: club.id, email: E2E.advisor, role: 'advisor' },
      { club_id: club.id, email: E2E.officer, role: 'officer' },
    ]),
    'e2e officers',
  );
  must(await db.from('app_admins').upsert({ email: E2E.admin }), 'e2e admin');

  const students = must(
    await db
      .from('students')
      .insert(
        [E2E.maya, E2E.jordan].map((s) => ({ id_code: s.code, first_name: s.first, last_name: s.last, grade: s.grade })),
      )
      .select('id'),
    'e2e students',
  );
  must(
    await db.from('memberships').insert(students.map((s) => ({ club_id: club.id, student_id: s.id }))),
    'e2e memberships',
  );
  return { clubId: club.id };
}
