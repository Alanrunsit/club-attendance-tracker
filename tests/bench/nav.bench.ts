import { test, type Page } from '@playwright/test';
import { adminClient, must } from '../../scripts/admin';
import { buildDemoData } from '../../scripts/demo-data';
import { loginAs } from '../e2e/helpers';

// Times every click between the main pages on a throwaway club full of made-up
// students, then deletes the club. Two numbers per click:
//   response: click → the URL changes (the new page, or its loading skeleton, is on screen)
//   done:     click → the real page is on screen (heading visible, no skeleton left)
// Run: BENCH_URL=http://localhost:3100 npx playwright test -c playwright.bench.config.ts

const SLUG = 'bench-demo';
const ADVISOR = 'bench-advisor@example.com';
const CODE = (n: number) => `BN${90001 + n}`;
const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 5);

async function cleanup() {
  const db = adminClient();
  must(await db.from('kiosk_locks').delete().eq('email', ADVISOR), 'clear locks');
  must(await db.from('club_officers').delete().eq('email', ADVISOR), 'clear officers');
  must(await db.from('clubs').delete().eq('slug', SLUG), 'delete club');
  must(await db.from('students').delete().like('id_code', 'BN%'), 'delete students');
}

async function buildClub(): Promise<string> {
  await cleanup();
  const db = adminClient();
  const demo = buildDemoData(new Date());
  const club = must<{ id: string }>(await db.from('clubs').insert({ name: 'Bench Club', slug: SLUG }).select('id').single(), 'club');
  must(await db.from('club_officers').insert({ club_id: club.id, email: ADVISOR, role: 'advisor' }), 'officer');
  const students = must<{ id: string; id_code: string }[]>(
    await db
      .from('students')
      .insert(demo.students.map((s, i) => ({ id_code: CODE(i), first_name: s.first_name, last_name: s.last_name, grade: s.grade })))
      .select('id, id_code'),
    'students',
  );
  const sid = new Map(demo.students.map((s, i) => [s.key, students.find((r) => r.id_code === CODE(i))!.id]));
  must(
    await db.from('memberships').insert(demo.students.map((s) => ({ club_id: club.id, student_id: sid.get(s.key)!, joined_at: s.joined_at }))),
    'memberships',
  );
  const mid = new Map<string, string>();
  for (const m of demo.meetings) {
    const row = must<{ id: string }>(
      await db
        .from('meetings')
        .insert({ club_id: club.id, title: m.title, kind: m.kind, opened_at: m.opened_at, closed_at: m.closed_at, opened_by: 'bench' })
        .select('id')
        .single(),
      m.title,
    );
    mid.set(m.id, row.id);
  }
  must(
    await db.from('checkins').insert(
      demo.checkins.map((c) => ({
        meeting_id: mid.get(c.meeting_key)!,
        student_id: sid.get(c.student_key)!,
        method: c.method,
        checked_in_at: c.checked_in_at,
        recorded_by: 'bench',
      })),
    ),
    'check-ins',
  );
  return mid.get(demo.meetings[demo.meetings.length - 1].id)!;
}

// `heading` is the destination's h1 text ('' for any).
type Step = { name: string; href: string; heading: string; link?: (page: Page) => ReturnType<Page['locator']> };

// Timed inside the page, from the click event to the first frame that shows
// each state. (Playwright's own waits back off to 500ms polls, which hides
// anything faster than that.)
async function timeClick(page: Page, step: Step) {
  const link = (step.link ? step.link(page) : page.locator(`a[href="${step.href}"]`)).filter({ visible: true }).first();
  await link.waitFor();
  const timing = page.evaluate(
    ({ href, heading }) =>
      new Promise<{ response: number; done: number }>((resolve) => {
        let t0 = -1;
        let response = -1;
        const shown = (el: Element) => (el as HTMLElement).offsetParent !== null;
        document.addEventListener('click', (e) => (t0 = e.timeStamp), { capture: true, once: true });
        const frame = () => {
          const now = performance.now();
          if (t0 >= 0 && response < 0 && location.pathname === href) response = now - t0;
          if (response >= 0) {
            const h1 = [...document.querySelectorAll('main h1')].some((h) => shown(h) && (h.textContent ?? '').includes(heading));
            const skeleton = [...document.querySelectorAll('[data-skeleton]')].some(shown);
            if (h1 && !skeleton) return resolve({ response: Math.round(response), done: Math.round(now - t0) });
          }
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
    { href: step.href, heading: step.heading },
  );
  await link.click();
  return timing;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

test('navigation timing', async ({ page }) => {
  const meetingId = await buildClub();
  try {
    await loginAs(page, ADVISOR);
    await page.goto('/');
    const base = `/c/${SLUG}`;
    const steps: Step[] = [
      { name: 'My clubs → Overview', href: base, heading: 'Bench Club' },
      { name: 'Overview → Meetings', href: `${base}/meetings`, heading: 'Meetings' },
      { name: 'Meetings → Members', href: `${base}/members`, heading: 'Members' },
      { name: 'Members → Settings', href: `${base}/settings`, heading: 'Settings' },
      { name: 'Settings → Overview', href: base, heading: 'Bench Club', link: (p) => p.locator(`nav a[href="${base}"]`) },
      {
        name: 'Overview → Meeting detail',
        href: `${base}/meetings/${meetingId}`,
        heading: '',
        link: (p) => p.locator(`a[href="${base}/meetings/${meetingId}"]`),
      },
      { name: 'Meeting → My clubs', href: '/', heading: 'Your clubs', link: (p) => p.locator('header a[href="/"]') },
    ];

    // Cold load of each page first, so the numbers below are warm navigations.
    for (const s of steps) await page.goto(s.href);
    await page.goto('/');

    const results = new Map<string, { response: number[]; done: number[] }>();
    for (let r = 0; r < ROUNDS; r++) {
      for (const s of steps) {
        const t = await timeClick(page, s);
        const entry = results.get(s.name) ?? { response: [], done: [] };
        entry.response.push(t.response);
        entry.done.push(t.done);
        results.set(s.name, entry);
      }
    }

    const fullLoad: Record<string, number> = {};
    for (const s of steps.slice(0, 4)) {
      const t0 = Date.now();
      await page.goto(s.href, { waitUntil: 'load' });
      await page.locator('main h1', { hasText: s.heading }).filter({ visible: true }).first().waitFor();
      fullLoad[s.href] = Date.now() - t0;
    }

    const rows = [...results].map(([name, v]) => ({ name, response: median(v.response), done: median(v.done) }));
    console.log('\nClick timings (median of %d, ms)', ROUNDS);
    console.table(rows);
    console.log('Full page loads (ms)');
    console.table(fullLoad);
  } finally {
    await cleanup();
  }
});
