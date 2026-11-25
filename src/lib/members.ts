import { schoolDate, toCsv } from './csv';
import type { CheckinRow, MeetingRow, MemberStats } from './stats';

export type MemberTableRow = {
  student_id: string;
  first_name: string;
  last_name: string;
  grade: number | null;
} & Pick<MemberStats, 'attended' | 'pct' | 'lastSeen' | 'missStreak' | 'slipping'>;

export type SortKey = 'name' | 'grade' | 'attended' | 'pct' | 'lastSeen' | 'missStreak';
export type SortDir = 'asc' | 'desc';

const byName = (a: MemberTableRow, b: MemberTableRow) =>
  a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name);

// Sorts by one column. Empty values (no %, never seen, guest grade) always go
// last; ties fall back to name.
export function sortMemberRows(rows: MemberTableRow[], key: SortKey, dir: SortDir): MemberTableRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === 'name') return sign * byName(a, b);
    const va = a[key];
    const vb = b[key];
    if (va === null && vb === null) return byName(a, b);
    if (va === null) return 1;
    if (vb === null) return -1;
    const cmp = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number);
    return sign * cmp || byName(a, b);
  });
}

export function membersCsv(rows: MemberTableRow[]): string {
  return toCsv(
    ['Name', 'Grade', 'Attended', 'Attendance %', 'Last seen', 'Missed in a row'],
    sortMemberRows(rows, 'missStreak', 'desc').map((r) => [
      `${r.first_name} ${r.last_name}`,
      r.grade ?? 'Guest',
      r.attended,
      r.pct,
      r.lastSeen ? schoolDate(r.lastSeen) : null,
      r.missStreak,
    ]),
  );
}

// Club home tiles. Turnout counts closed meetings of kind 'meeting' only.
export function clubOverview(
  memberCount: number,
  meetings: MeetingRow[],
  checkins: CheckinRow[],
): { members: number; meetingsHeld: number; avgTurnout: number | null } {
  const held = new Set(meetings.filter((m) => m.kind === 'meeting' && m.closed_at !== null).map((m) => m.id));
  const total = checkins.filter((c) => held.has(c.meeting_id)).length;
  return {
    members: memberCount,
    meetingsHeld: held.size,
    avgTurnout: held.size === 0 ? null : Math.round((10 * total) / held.size) / 10,
  };
}

// A club always keeps at least one advisor.
export function canRemoveOfficer(officers: { email: string; role: 'advisor' | 'officer' }[], email: string): boolean {
  const target = officers.find((o) => o.email === email);
  if (!target) return false;
  if (target.role === 'officer') return true;
  return officers.filter((o) => o.role === 'advisor').length > 1;
}
