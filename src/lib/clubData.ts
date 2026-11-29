import 'server-only';
import type { ServerSupabase } from './supabase/server';
import { computeMemberStats, type CheckinRow, type MeetingRow } from './stats';
import type { MemberTableRow } from './members';

const PAGE = 1000; // PostgREST returns at most this many rows per request

// Reads every page of a query, so big clubs aren't cut off at 1000 rows.
async function fetchAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

type MemberJoin = {
  student_id: string;
  joined_at: string;
  students: { first_name: string; last_name: string; grade: number | null } | null;
};

// Everything the members table, members export, and club home need.
// Filtered by the club's slug (joined in) rather than its id, so pages can
// start this alongside requireOfficer() instead of waiting for it. Row-level
// security still limits every row to clubs you run.
export async function loadClubStats(supabase: ServerSupabase, slug: string) {
  const [members, meetings, checkins] = await Promise.all([
    fetchAll<MemberJoin>((a, b) =>
      supabase
        .from('memberships')
        .select('student_id, joined_at, students(first_name, last_name, grade), clubs!inner()')
        .eq('clubs.slug', slug)
        .order('student_id')
        .range(a, b)
        .returns<MemberJoin[]>(),
    ),
    fetchAll<MeetingRow>((a, b) =>
      supabase
        .from('meetings')
        .select('id, title, kind, opened_at, closed_at, clubs!inner()')
        .eq('clubs.slug', slug)
        .order('opened_at')
        .range(a, b),
    ),
    fetchAll<CheckinRow>((a, b) =>
      supabase
        .from('checkins')
        .select('meeting_id, student_id, meetings!inner(clubs!inner())')
        .eq('meetings.clubs.slug', slug)
        .order('id')
        .range(a, b),
    ),
  ]);

  const stats = computeMemberStats(members, meetings, checkins);
  const rows: MemberTableRow[] = members
    .filter((m) => m.students)
    .map((m) => {
      const s = stats.get(m.student_id)!;
      return {
        student_id: m.student_id,
        first_name: m.students!.first_name,
        last_name: m.students!.last_name,
        grade: m.students!.grade,
        attended: s.attended,
        pct: s.pct,
        lastSeen: s.lastSeen,
        missStreak: s.missStreak,
        slipping: s.slipping,
      };
    });
  return {
    rows,
    meetings,
    checkins: checkins.map(({ meeting_id, student_id }) => ({ meeting_id, student_id })),
    memberships: members.map(({ student_id, joined_at }) => ({ student_id, joined_at })),
  };
}
