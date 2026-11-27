import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOfficer } from '@/lib/auth';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { loadMeeting } from '@/lib/meetingData';
import { Avatar, Pill, btn, panel } from '@/components/ui';
import { AddStudent, RemoveButton } from './MeetingEditors';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

const time = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

const METHOD: Record<string, { tone: 'neutral' | 'wait' | 'accent'; label: string }> = {
  scan: { tone: 'neutral', label: 'scanned ID' },
  name: { tone: 'wait', label: 'typed name' },
  manual: { tone: 'accent', label: 'added by an officer' },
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
  const members = (memberRows ?? []).map((m) => m.students).filter((s): s is NonNullable<MemberJoin['students']> => Boolean(s));
  const here = new Set(rows.map((r) => r.student_id));
  const absent = members
    .filter((s) => !here.has(s.id))
    .sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name));
  const membersHere = members.length - absent.length;
  const share = members.length ? Math.round((100 * membersHere) / members.length) : null;
  const byMethod = (m: string) => rows.filter((r) => r.method === m).length;
  const guests = rows.length - membersHere;

  const opened = new Date(meeting.opened_at);
  const live = !meeting.closed_at;
  return (
    <div className="space-y-6">
      <Link href={`/c/${slug}`} className="inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink">
        <span aria-hidden>←</span> {club.name}
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="display text-3xl font-semibold">{meeting.title}</h1>
            {meeting.kind === 'event' && <Pill tone="event">Event</Pill>}
            {live && (
              <Pill tone="go">
                <span className="live-dot size-1.5 rounded-full bg-go" aria-hidden /> Live
              </Pill>
            )}
          </div>
          <p className="mt-1.5 text-ink-2">
            {day.format(opened)} · {time.format(opened)}
            {meeting.closed_at ? `–${time.format(new Date(meeting.closed_at))}` : ', still open'}
          </p>
        </div>
        <form
          action={`/c/${slug}/meetings/${meeting.id}/export`}
          method="get"
          className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface py-2 pr-2 pl-4"
        >
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" name="ids" value="1" className="size-4 accent-accent" />
            Include ID numbers
          </label>
          <button className={btn.dark}>
            <svg viewBox="0 0 16 16" aria-hidden className="size-4">
              <path d="M8 2.5v8m0 0L4.5 7M8 10.5L11.5 7M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Export CSV
          </button>
        </form>
      </div>

      <section className={`${panel} grid gap-6 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center`}>
        <div>
          <p className="text-5xl font-semibold tracking-tight">{rows.length}</p>
          <p className="text-sm text-ink-2">checked in</p>
        </div>
        <div className="space-y-2.5">
          {share !== null && (
            <>
              <p className="text-sm">
                <span className="font-semibold">
                  {membersHere} of {members.length} members
                </span>{' '}
                <span className="text-ink-2">
                  ({share}%){guests > 0 && `, plus ${guests} not on the club list yet`}
                </span>
              </p>
              <div
                className="h-2 overflow-hidden rounded-full bg-accent-soft"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={share}
                aria-label="Share of members here"
              >
                <div className="h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
              </div>
            </>
          )}
          <p className="text-sm text-ink-3">
            {byMethod('scan')} scanned an ID · {byMethod('name')} typed their name · {byMethod('manual')} added by an officer
          </p>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="here-title" className={`${panel} overflow-hidden`}>
          <h2 id="here-title" className="border-b border-line px-5 py-3 font-semibold">
            Who came
          </h2>
          {rows.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-medium">Nobody&apos;s checked in yet</p>
              <p className="mt-1 text-sm text-ink-2">
                {live
                  ? 'Names appear here as students scan in at the kiosk.'
                  : 'If people came but didn’t scan, add them from the list on the right.'}
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs tracking-wide text-ink-3 uppercase">
                <tr>
                  <th className="px-5 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Grade</th>
                  <th className="px-3 py-2 font-medium">Time</th>
                  <th className="px-3 py-2 font-medium">How</th>
                  <th className="px-5 py-2">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.checkin_id} className="group border-t border-line transition-colors hover:bg-sunken/60">
                    <td className="px-5 py-2">
                      <span className="flex items-center gap-3">
                        <Avatar name={`${r.first_name} ${r.last_name}`} />
                        <span className="font-medium">
                          {r.first_name} {r.last_name}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-ink-2 tabular-nums">{r.grade ?? 'Guest'}</td>
                    <td className="px-3 py-2 text-ink-2 tabular-nums">{time.format(new Date(r.checked_in_at))}</td>
                    <td className="px-3 py-2">
                      <Pill tone={METHOD[r.method].tone}>
                        <span>{r.method}</span>
                        <span className="sr-only">: {METHOD[r.method].label}</span>
                      </Pill>
                    </td>
                    <td className="px-5 py-2 text-right">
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
    </div>
  );
}
