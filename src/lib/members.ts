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

export type Mark = 'here' | 'missed' | 'none';

// Each member's last `n` closed meetings, oldest first, for the dots on the
// members table. Same rules as attendance %: events and the open meeting don't
// count, and meetings before someone joined are 'none' unless they came.
export function recentHistory(
  members: { student_id: string; joined_at: string }[],
  meetings: MeetingRow[],
  checkins: CheckinRow[],
  n: number,
): { meetings: MeetingRow[]; byStudent: Map<string, Mark[]> } {
  const recent = meetings
    .filter((m) => m.kind === 'meeting' && m.closed_at !== null)
    .sort((a, b) => a.opened_at.localeCompare(b.opened_at))
    .slice(-n);
  const ids = new Set(recent.map((m) => m.id));
  const went = new Set(checkins.filter((c) => ids.has(c.meeting_id)).map((c) => `${c.student_id}:${c.meeting_id}`));
  const byStudent = new Map<string, Mark[]>();
  for (const member of members) {
    byStudent.set(
      member.student_id,
      recent.map((m) =>
        went.has(`${member.student_id}:${m.id}`) ? 'here' : m.opened_at >= member.joined_at ? 'missed' : 'none',
      ),
    );
  }
  return { meetings: recent, byStudent };
}
