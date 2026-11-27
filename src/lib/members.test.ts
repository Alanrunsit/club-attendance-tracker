import { describe, expect, test } from 'vitest';
import { canRemoveOfficer, clubOverview, membersCsv, recentHistory, sortMemberRows, type MemberTableRow } from './members';
import type { MeetingRow } from './stats';

const row = (over: Partial<MemberTableRow>): MemberTableRow => ({
  student_id: 'x',
  first_name: 'A',
  last_name: 'A',
  grade: 10,
  attended: 0,
  pct: null,
  lastSeen: null,
  missStreak: 0,
  slipping: false,
  ...over,
});

const maya = row({ student_id: 'm', first_name: 'Maya', last_name: 'Chen', grade: 10, attended: 5, pct: 100, lastSeen: '2026-10-29T19:00:00Z', missStreak: 0 });
const jordan = row({ student_id: 'j', first_name: 'Jordan', last_name: 'Rivera', grade: 11, attended: 1, pct: 25, lastSeen: '2026-10-08T19:00:00Z', missStreak: 3, slipping: true });
const sam = row({ student_id: 's', first_name: 'Sam', last_name: 'Patel', grade: null, attended: 0, pct: null, lastSeen: null, missStreak: 1 });

describe('sortMemberRows', () => {
  test('default: most missed in a row first, then by name', () => {
    expect(sortMemberRows([maya, sam, jordan], 'missStreak', 'desc').map((r) => r.first_name)).toEqual(['Jordan', 'Sam', 'Maya']);
  });

  test('name sorts by last name then first', () => {
    expect(sortMemberRows([jordan, sam, maya], 'name', 'asc').map((r) => r.last_name)).toEqual(['Chen', 'Patel', 'Rivera']);
  });

  test('empty values (no %, never seen, guest) sort last either way', () => {
    expect(sortMemberRows([sam, maya, jordan], 'pct', 'asc').map((r) => r.first_name)).toEqual(['Jordan', 'Maya', 'Sam']);
    expect(sortMemberRows([sam, maya, jordan], 'pct', 'desc').map((r) => r.first_name)).toEqual(['Maya', 'Jordan', 'Sam']);
    expect(sortMemberRows([sam, maya, jordan], 'lastSeen', 'desc').map((r) => r.first_name)).toEqual(['Maya', 'Jordan', 'Sam']);
    expect(sortMemberRows([sam, maya, jordan], 'grade', 'asc').map((r) => r.first_name)).toEqual(['Maya', 'Jordan', 'Sam']);
  });
});

describe('membersCsv', () => {
  test('same columns as the table, school-local date', () => {
    const csv = membersCsv([maya, jordan, sam]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Name,Grade,Attended,Attendance %,Last seen,Missed in a row');
    expect(lines[1]).toBe('Jordan Rivera,11,1,25,2026-10-08,3');
    expect(lines).toContain('Sam Patel,Guest,0,,,1');
    expect(lines).toContain('Maya Chen,10,5,100,2026-10-29,0');
  });
});

describe('clubOverview', () => {
  const m = (id: string, kind: 'meeting' | 'event', closed = true): MeetingRow => ({
    id,
    title: id,
    kind,
    opened_at: '2026-10-01T19:00:00Z',
    closed_at: closed ? '2026-10-01T20:00:00Z' : null,
  });

  test('average turnout over closed meetings only, events and open ones excluded', () => {
    const meetings = [m('a', 'meeting'), m('b', 'meeting'), m('e', 'event'), m('live', 'meeting', false)];
    const checkins = [
      ...['1', '2', '3'].map((s) => ({ meeting_id: 'a', student_id: s })),
      { meeting_id: 'b', student_id: '1' },
      ...['1', '2', '3', '4', '5'].map((s) => ({ meeting_id: 'e', student_id: s })),
      { meeting_id: 'live', student_id: '9' },
    ];
    expect(clubOverview(12, meetings, checkins)).toEqual({ members: 12, meetingsHeld: 2, avgTurnout: 2 });
  });

  test('no meetings yet', () => {
    expect(clubOverview(0, [], [])).toEqual({ members: 0, meetingsHeld: 0, avgTurnout: null });
  });

  test('rounds to one decimal', () => {
    const meetings = [m('a', 'meeting'), m('b', 'meeting'), m('c', 'meeting')];
    const checkins = [{ meeting_id: 'a', student_id: '1' }, { meeting_id: 'b', student_id: '1' }, { meeting_id: 'b', student_id: '2' }];
    expect(clubOverview(2, meetings, checkins).avgTurnout).toBe(1);
    expect(clubOverview(2, meetings.slice(0, 2), checkins).avgTurnout).toBe(1.5);
  });
});

describe('canRemoveOfficer', () => {
  const officers = [
    { email: 'adv@example.com', role: 'advisor' as const },
    { email: 'off@example.com', role: 'officer' as const },
  ];

  test('officers can always be removed', () => {
    expect(canRemoveOfficer(officers, 'off@example.com')).toBe(true);
  });

  test('the last advisor cannot be removed', () => {
    expect(canRemoveOfficer(officers, 'adv@example.com')).toBe(false);
  });

  test('an advisor can be removed when another advisor remains', () => {
    expect(canRemoveOfficer([...officers, { email: 'adv2@example.com', role: 'advisor' }], 'adv@example.com')).toBe(true);
  });

  test('unknown email: nothing to remove', () => {
    expect(canRemoveOfficer(officers, 'nobody@example.com')).toBe(false);
  });
});

describe('recentHistory', () => {
  const m = (id: string, day: string, over: Partial<MeetingRow> = {}): MeetingRow => ({
    id,
    title: id,
    kind: 'meeting',
    opened_at: `2026-10-${day}T19:00:00Z`,
    closed_at: `2026-10-${day}T20:00:00Z`,
    ...over,
  });
  const meetings = [m('a', '01'), m('b', '08'), m('ev', '10', { kind: 'event' }), m('c', '15'), m('open', '22', { closed_at: null })];

  test('one mark per closed meeting (not events, not the open one), oldest first', () => {
    const h = recentHistory([{ student_id: 'x', joined_at: '2026-09-01T00:00:00Z' }], meetings, [{ meeting_id: 'b', student_id: 'x' }], 8);
    expect(h.meetings.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(h.byStudent.get('x')).toEqual(['missed', 'here', 'missed']);
  });

  test('meetings before someone joined are blank, unless they came', () => {
    const h = recentHistory(
      [{ student_id: 'x', joined_at: '2026-10-05T00:00:00Z' }, { student_id: 'y', joined_at: '2026-10-20T00:00:00Z' }],
      meetings,
      [{ meeting_id: 'a', student_id: 'y' }],
      8,
    );
    expect(h.byStudent.get('x')).toEqual(['none', 'missed', 'missed']);
    expect(h.byStudent.get('y')).toEqual(['here', 'none', 'none']);
  });

  test('keeps only the last n meetings', () => {
    const h = recentHistory([{ student_id: 'x', joined_at: '2026-09-01T00:00:00Z' }], meetings, [], 2);
    expect(h.meetings.map((x) => x.id)).toEqual(['b', 'c']);
  });
});
