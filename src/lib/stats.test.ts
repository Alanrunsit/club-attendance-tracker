import { describe, expect, test } from 'vitest';
import { computeMemberStats, turnoutByMeeting, type CheckinRow, type MeetingRow } from './stats';

const day = (d: number) => `2026-10-${String(d).padStart(2, '0')}T19:00:00.000Z`;
const meeting = (id: string, d: number, kind: 'meeting' | 'event' = 'meeting', open = false): MeetingRow => ({
  id, title: id, kind, opened_at: day(d), closed_at: open ? null : day(d),
});
// Five weekly meetings, one event between m4 and m5, one meeting in progress.
const meetings = [
  meeting('m1', 1), meeting('m2', 8), meeting('m3', 15), meeting('m4', 22),
  meeting('e1', 25, 'event'), meeting('m5', 29), meeting('live', 30, 'meeting', true),
];
const went = (student: string, ...ids: string[]): CheckinRow[] => ids.map((meeting_id) => ({ meeting_id, student_id: student }));
const stats = (joined: string, checkins: CheckinRow[]) =>
  computeMemberStats([{ student_id: 's', joined_at: joined }], meetings, checkins).get('s')!;

describe('computeMemberStats', () => {
  test('events never count toward attendance or the miss streak', () => {
    const s = stats(day(1), went('s', 'm1', 'm2', 'e1'));
    expect(s).toMatchObject({ attended: 2, eligible: 5, pct: 40, missStreak: 3, slipping: true });
  });

  test('missing an event does not break a perfect record', () => {
    const s = stats(day(1), went('s', 'm1', 'm2', 'm3', 'm4', 'm5'));
    expect(s).toMatchObject({ pct: 100, missStreak: 0, slipping: false });
  });

  test('meetings before joining are excluded unless attended', () => {
    const s = stats(day(20), went('s', 'm2', 'm4'));
    expect(s).toMatchObject({ attended: 2, eligible: 3, pct: 67, missStreak: 1 });
  });

  test('a meeting still in progress is not a miss', () => {
    const s = stats(day(1), went('s', 'm1', 'm2', 'm3', 'm4', 'm5'));
    expect(s.eligible).toBe(5);
  });

  test('two misses in a row is not slipping, three is', () => {
    expect(stats(day(1), went('s', 'm1', 'm2', 'm3')).slipping).toBe(false);
    expect(stats(day(1), went('s', 'm1', 'm2')).slipping).toBe(true);
  });

  test('brand-new member has null pct and no streak', () => {
    const s = stats(day(30), []);
    expect(s).toEqual({ attended: 0, eligible: 0, pct: null, missStreak: 0, slipping: false, lastSeen: null });
  });

  test('lastSeen includes events', () => {
    expect(stats(day(1), went('s', 'm1', 'e1')).lastSeen).toBe(day(25));
  });
});

describe('turnoutByMeeting', () => {
  test('closed meetings and events, oldest first, with counts', () => {
    const t = turnoutByMeeting(meetings, [...went('a', 'm1', 'live'), ...went('b', 'm1', 'e1')]);
    expect(t.map((x) => x.meetingId)).toEqual(['m1', 'm2', 'm3', 'm4', 'e1', 'm5']);
    expect(t[0]).toEqual({ meetingId: 'm1', title: 'm1', kind: 'meeting', date: day(1), count: 2 });
    expect(t[4].count).toBe(1);
  });
});
