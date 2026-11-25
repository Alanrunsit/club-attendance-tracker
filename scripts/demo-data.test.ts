import { describe, expect, test } from 'vitest';
import { computeMemberStats, type MeetingRow } from '../src/lib/stats';
import { buildDemoData } from './demo-data';

const now = new Date('2026-11-24T17:00:00Z');
const demo = buildDemoData(now);

const meetings: MeetingRow[] = demo.meetings.map((m) => ({ ...m }));
const stats = computeMemberStats(
  demo.students.map((s) => ({ student_id: s.key, joined_at: s.joined_at })),
  meetings,
  demo.checkins.map((c) => ({ meeting_id: c.meeting_key, student_id: c.student_key })),
);
const all = [...stats.values()];

describe('buildDemoData', () => {
  test('30 students with codes 90001-90030 and grades 9-12', () => {
    expect(demo.students).toHaveLength(30);
    expect(demo.students.map((s) => s.id_code)).toEqual(Array.from({ length: 30 }, (_, i) => String(90001 + i)));
    expect(demo.students.every((s) => s.grade >= 9 && s.grade <= 12)).toBe(true);
    expect(new Set(demo.students.map((s) => `${s.first_name} ${s.last_name}`)).size).toBe(30);
  });

  test('8 closed weekly meetings ending last week, plus one Halloween event', () => {
    const weekly = demo.meetings.filter((m) => m.kind === 'meeting');
    expect(weekly).toHaveLength(8);
    expect(demo.meetings.every((m) => m.closed_at !== null)).toBe(true);
    const last = new Date(weekly[weekly.length - 1].opened_at).getTime();
    const daysAgo = (now.getTime() - last) / 86_400_000;
    expect(daysAgo).toBeGreaterThanOrEqual(7);
    expect(daysAgo).toBeLessThan(14);
    for (let i = 1; i < weekly.length; i++) {
      expect(new Date(weekly[i].opened_at).getTime() - new Date(weekly[i - 1].opened_at).getTime()).toBe(7 * 86_400_000);
    }
    const events = demo.meetings.filter((m) => m.kind === 'event');
    expect(events).toHaveLength(1);
    expect(events[0].title).toMatch(/Halloween/);
    expect(events[0].opened_at.slice(5, 10)).toBe('10-31');
  });

  test('exactly 3 slipping, a few at 100%, most between 60 and 90%', () => {
    expect(all.filter((s) => s.slipping)).toHaveLength(3);
    const perfect = all.filter((s) => s.pct === 100).length;
    expect(perfect).toBeGreaterThanOrEqual(3);
    expect(perfect).toBeLessThanOrEqual(6);
    const middle = all.filter((s) => s.pct !== null && s.pct >= 60 && s.pct <= 90).length;
    expect(middle).toBeGreaterThan(15);
  });

  test('same output every run', () => {
    expect(buildDemoData(now)).toEqual(demo);
  });

  test('every meeting has check-ins; no student checks in twice to one meeting', () => {
    const keys = demo.checkins.map((c) => `${c.meeting_key}/${c.student_key}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const m of demo.meetings) expect(demo.checkins.some((c) => c.meeting_key === m.id)).toBe(true);
  });
});
