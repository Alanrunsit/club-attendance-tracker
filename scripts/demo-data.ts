// Fake Code Club history for the demo video: 30 made-up students, 8 weekly
// meetings ending last week, and a Halloween social. Deterministic, so every
// run of `npm run seed -- --demo` looks the same (relative to today's date).
// Every name here is invented. Never put real students in this file.

export type DemoStudent = { key: string; id_code: string; first_name: string; last_name: string; grade: number; joined_at: string };
export type DemoMeeting = { id: string; title: string; kind: 'meeting' | 'event'; opened_at: string; closed_at: string };
export type DemoCheckin = { meeting_key: string; student_key: string; method: 'scan' | 'name'; checked_in_at: string };

const NAMES: [string, string][] = [
  ['Avery', 'Lindqvist'], ['Mateo', 'Okonkwo'], ['Priya', 'Halvorsen'], ['Jonah', 'Takeda'],
  ['Zoe', 'Marchetti'], ['Elijah', 'Brandvold'], ['Nadia', 'Quintero'], ['Owen', 'Sasaki'],
  ['Lucia', 'Fenwick'], ['Kai', 'Abernathy'], ['Imani', 'Castellano'], ['Theo', 'Rasmussen'],
  ['Hana', 'Delacroix'], ['Rafael', 'Nakamura'], ['Maya', 'Thorne'], ['Isaac', 'Valdivia'],
  ['Leila', 'Ostrowski'], ['Caleb', 'Iwasaki'], ['Sofia', 'Kettering'], ['Dev', 'Arceneaux'],
  ['Amara', 'Whitlock'], ['Felix', 'Moreau'], ['Yara', 'Lindgren'], ['Noah', 'Bertrand'],
  ['Ines', 'Kowalczyk'], ['Ravi', 'Ellingsen'], ['Clara', 'Montague'], ['Samir', 'Oyelaran'],
  ['Tessa', 'Vandermeer'], ['Luca', 'Haverford'],
];

const DAY = 86_400_000;
const PERFECT = [0, 1, 2, 3];
const SLIPPING = [4, 5, 6];
const LATE_JOINERS = [7, 8];

// Small seeded PRNG (mulberry32) so the history is the same every run.
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Wednesday 20:00 UTC (3pm New York in winter) between 7 and 13 days ago.
function lastWeeksMeeting(now: Date): Date {
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const d = new Date(Date.UTC(weekAgo.getUTCFullYear(), weekAgo.getUTCMonth(), weekAgo.getUTCDate(), 20));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() - 3 + 7) % 7));
  if (d.getTime() > weekAgo.getTime()) d.setUTCDate(d.getUTCDate() - 7);
  return d;
}

function lastHalloween(now: Date): Date {
  const thisYear = new Date(Date.UTC(now.getUTCFullYear(), 9, 31, 22));
  return thisYear.getTime() < now.getTime() ? thisYear : new Date(Date.UTC(now.getUTCFullYear() - 1, 9, 31, 22));
}

const iso = (ms: number) => new Date(ms).toISOString();

export function buildDemoData(now: Date) {
  const rand = rng(20261031);
  const last = lastWeeksMeeting(now).getTime();

  const weekly: DemoMeeting[] = Array.from({ length: 8 }, (_, i) => {
    const opened = last - (7 - i) * 7 * DAY;
    return { id: `w${i + 1}`, title: `Week ${i + 1}`, kind: 'meeting', opened_at: iso(opened), closed_at: iso(opened + 60 * 60_000) };
  });
  const halloweenAt = lastHalloween(now).getTime();
  const halloween: DemoMeeting = {
    id: 'halloween',
    title: 'Halloween social',
    kind: 'event',
    opened_at: iso(halloweenAt),
    closed_at: iso(halloweenAt + 2 * 60 * 60_000),
  };

  const firstAt = new Date(weekly[0].opened_at).getTime();
  const students: DemoStudent[] = NAMES.map(([first_name, last_name], i) => ({
    key: `s${i + 1}`,
    id_code: String(90001 + i),
    first_name,
    last_name,
    grade: 9 + (i % 4),
    joined_at: iso(LATE_JOINERS.includes(i) ? new Date(weekly[4].opened_at).getTime() - 2 * DAY : firstAt - 3 * DAY),
  }));

  const checkins: DemoCheckin[] = [];
  const add = (m: DemoMeeting, s: DemoStudent) =>
    checkins.push({
      meeting_key: m.id,
      student_key: s.key,
      method: rand() < 0.07 ? 'name' : 'scan',
      checked_in_at: iso(new Date(m.opened_at).getTime() + Math.floor(rand() * 12 * 60_000)),
    });

  students.forEach((s, i) => {
    const eligible = LATE_JOINERS.includes(i) ? weekly.slice(4) : weekly;
    let went: boolean[];
    if (PERFECT.includes(i)) {
      went = eligible.map(() => true);
    } else if (SLIPPING.includes(i)) {
      // Came early in the term, then missed the last three in a row.
      went = eligible.map((_, j) => j < eligible.length - 3 && (j < 2 || rand() < 0.7));
    } else {
      const p = 0.6 + rand() * 0.3;
      went = eligible.map(() => rand() < p);
      const n = went.length;
      if (!went[n - 1] && !went[n - 2] && !went[n - 3]) went[n - 1] = true; // only 3 slipping
      if (went.every(Boolean)) went[0] = false; // only the chosen few at 100%
    }
    eligible.forEach((m, j) => went[j] && add(m, s));
    if (rand() < (SLIPPING.includes(i) ? 0.2 : 0.55)) add(halloween, s);
  });

  checkins.sort((a, b) => a.checked_in_at.localeCompare(b.checked_in_at));
  return { students, meetings: [...weekly, halloween].sort((a, b) => a.opened_at.localeCompare(b.opened_at)), checkins };
}
