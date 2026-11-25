import { notFound } from 'next/navigation';
import { requireOfficer } from '@/lib/auth';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { loadMeeting } from '@/lib/meetingData';
import { AddStudent, RemoveButton } from './MeetingEditors';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

const time = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const BADGE: Record<string, string> = {
  scan: 'bg-zinc-100 text-zinc-700',
  name: 'bg-amber-100 text-amber-900',
  manual: 'bg-sky-100 text-sky-900',
};

type MemberJoin = { students: { id: string; first_name: string; last_name: string; grade: number | null } | null };

export default async function MeetingPage({ params }: PageProps<'/c/[slug]/meetings/[id]'>) {
  const { slug, id } = await params;
  const { supabase, club } = await requireOfficer(slug);
  const data = await loadMeeting(supabase, club.id, id);
  if (!data) notFound();
  const { meeting, rows } = data;

  const { data: memberRows } = await supabase
    .from('memberships')
    .select('students(id, first_name, last_name, grade)')
    .eq('club_id', club.id)
    .returns<MemberJoin[]>();
  const here = new Set(rows.map((r) => r.student_id));
  const absent = (memberRows ?? [])
    .map((m) => m.students)
    .filter((s): s is NonNullable<MemberJoin['students']> => Boolean(s) && !here.has(s!.id))
    .sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name));

  const opened = new Date(meeting.opened_at);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{meeting.title}</h1>
          <p className="mt-1 text-zinc-600">
            {day.format(opened)} · {time.format(opened)}
            {meeting.closed_at ? `–${time.format(new Date(meeting.closed_at))}` : ' · in progress'}
            {meeting.kind === 'event' && (
              <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-sm text-violet-900">Event</span>
            )}
          </p>
        </div>
        <form action={`/c/${slug}/meetings/${meeting.id}/export`} method="get" className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input type="checkbox" name="ids" value="1" className="size-4" />
            Include ID numbers
          </label>
          <button className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700">Export CSV</button>
        </form>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white">
        <p className="border-b border-zinc-200 px-5 py-3 text-sm text-zinc-600">
          <span className="font-semibold text-zinc-900">{rows.length}</span> checked in
        </p>
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-zinc-500">Nobody checked in yet.</p>
        ) : (
          <table className="w-full text-left">
            <thead className="text-sm text-zinc-500">
              <tr>
                <th className="px-5 py-2 font-medium">Name</th>
                <th className="px-5 py-2 font-medium">Grade</th>
                <th className="px-5 py-2 font-medium">Time</th>
                <th className="px-5 py-2 font-medium">Method</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.checkin_id} className="border-t border-zinc-100">
                  <td className="px-5 py-2.5">
                    {r.first_name} {r.last_name}
                  </td>
                  <td className="px-5 py-2.5 text-zinc-600">{r.grade ?? 'Guest'}</td>
                  <td className="px-5 py-2.5 tabular-nums text-zinc-600">{time.format(new Date(r.checked_in_at))}</td>
                  <td className="px-5 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-sm ${BADGE[r.method]}`}>{r.method}</span>
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <RemoveButton
                      slug={slug}
                      meetingId={meeting.id}
                      checkinId={r.checkin_id}
                      name={`${r.first_name} ${r.last_name}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <AddStudent slug={slug} meetingId={meeting.id} candidates={absent} />
    </div>
  );
}
