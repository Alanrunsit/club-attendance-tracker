import 'server-only';
import type { ServerSupabase } from './supabase/server';
import type { MeetingCsvRow } from './csv';

export type Meeting = {
  id: string;
  title: string;
  kind: 'meeting' | 'event';
  opened_at: string;
  closed_at: string | null;
};

export type AttendanceRow = MeetingCsvRow & { checkin_id: string; student_id: string };

type CheckinJoin = {
  id: string;
  method: MeetingCsvRow['method'];
  checked_in_at: string;
  students: { id: string; first_name: string; last_name: string; grade: number | null; id_code: string | null } | null;
};

// One meeting of this club (null if it belongs to another club), with who came.
export async function loadMeeting(
  supabase: ServerSupabase,
  clubId: string,
  meetingId: string,
): Promise<{ meeting: Meeting; rows: AttendanceRow[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(meetingId)) return null;
  // Both at once. Row-level security already limits check-ins to clubs you
  // run, and the rows are thrown away unless the meeting belongs to this club.
  const [{ data: meeting }, { data }] = await Promise.all([
    supabase
      .from('meetings')
      .select('id, title, kind, opened_at, closed_at')
      .eq('id', meetingId)
      .eq('club_id', clubId)
      .maybeSingle<Meeting>(),
    supabase
      .from('checkins')
      .select('id, method, checked_in_at, students(id, first_name, last_name, grade, id_code)')
      .eq('meeting_id', meetingId)
      .order('checked_in_at')
      .returns<CheckinJoin[]>(),
  ]);
  if (!meeting) return null;

  const rows = (data ?? [])
    .filter((c) => c.students)
    .map((c) => ({
      checkin_id: c.id,
      student_id: c.students!.id,
      first_name: c.students!.first_name,
      last_name: c.students!.last_name,
      grade: c.students!.grade,
      id_code: c.students!.id_code,
      checked_in_at: c.checked_in_at,
      method: c.method,
    }));
  return { meeting, rows };
}
