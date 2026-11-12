export type MeetingRow = { id: string; title: string; kind: 'meeting' | 'event'; opened_at: string; closed_at: string | null };
export type CheckinRow = { meeting_id: string; student_id: string };
export type MemberRow = { student_id: string; joined_at: string };
export type MemberStats = {
  attended: number;
  eligible: number;
  pct: number | null;
  missStreak: number;
  slipping: boolean;
  lastSeen: string | null;
};

export const SLIPPING_STREAK = 3;

const byOpenedAt = (a: MeetingRow, b: MeetingRow) => a.opened_at.localeCompare(b.opened_at);

// Only closed meetings count: a meeting in progress isn't a miss yet.
// Only kind 'meeting' counts toward attendance; events are tracked separately.
export function computeMemberStats(
  members: MemberRow[],
  meetings: MeetingRow[],
  checkins: CheckinRow[],
): Map<string, MemberStats> {
  const closed = meetings.filter((m) => m.closed_at !== null).sort(byOpenedAt);
  const attendedBy = new Map<string, Set<string>>();
  for (const c of checkins) {
    if (!attendedBy.has(c.student_id)) attendedBy.set(c.student_id, new Set());
    attendedBy.get(c.student_id)!.add(c.meeting_id);
  }

  const result = new Map<string, MemberStats>();
  for (const member of members) {
    const went = attendedBy.get(member.student_id) ?? new Set<string>();
    const eligible = closed.filter(
      (m) => m.kind === 'meeting' && (m.opened_at >= member.joined_at || went.has(m.id)),
    );
    const attended = eligible.filter((m) => went.has(m.id)).length;

    let missStreak = 0;
    for (let i = eligible.length - 1; i >= 0 && !went.has(eligible[i].id); i--) missStreak++;

    const seen = closed.filter((m) => went.has(m.id));
    result.set(member.student_id, {
      attended,
      eligible: eligible.length,
      pct: eligible.length === 0 ? null : Math.round((100 * attended) / eligible.length),
      missStreak,
      slipping: missStreak >= SLIPPING_STREAK,
      lastSeen: seen.length ? seen[seen.length - 1].opened_at : null,
    });
  }
  return result;
}

export function turnoutByMeeting(
  meetings: MeetingRow[],
  checkins: CheckinRow[],
): { meetingId: string; title: string; kind: MeetingRow['kind']; date: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const c of checkins) counts.set(c.meeting_id, (counts.get(c.meeting_id) ?? 0) + 1);
  return meetings
    .filter((m) => m.closed_at !== null)
    .sort(byOpenedAt)
    .map((m) => ({ meetingId: m.id, title: m.title, kind: m.kind, date: m.opened_at, count: counts.get(m.id) ?? 0 }));
}
