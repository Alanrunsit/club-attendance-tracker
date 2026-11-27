import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOfficer } from '@/lib/auth';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { loadMeeting } from '@/lib/meetingData';
import { Pill, btn, panel } from '@/components/ui';
import { AddStudent, AttendanceList, LiveRefresh } from './MeetingEditors';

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
      {live && <LiveRefresh />}
      <Link
        href={`/c/${slug}/meetings`}
        className="inline-flex items-center gap-1 rounded-md text-sm text-ink-2 transition-colors hover:text-ink"
      >
        <span aria-hidden>←</span> All meetings
      </Link>

      <div className="rise flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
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
          className="flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface py-2 pr-2 pl-4 sm:w-auto"
        >
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2 select-none">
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

      <section
        className={`rise grid gap-6 rounded-2xl p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:p-7 ${
          live ? 'bg-go text-surface' : `${panel}`
        }`}
        style={{ '--i': 1 } as React.CSSProperties}
      >
        <div className="flex items-baseline gap-3 sm:block">
          <p className="overflow-hidden text-6xl leading-none font-semibold tracking-tight tabular-nums">
            <span key={rows.length} className="tick-in inline-block">
              {rows.length}
            </span>
          </p>
          <p className={`text-sm sm:mt-1 ${live ? 'text-surface/80' : 'text-ink-2'}`}>checked in</p>
        </div>
        <div className="space-y-2.5">
          {share !== null && (
            <>
              <p className="text-sm">
                <span className="font-semibold">
                  {membersHere} of {members.length} members
                </span>{' '}
                <span className={live ? 'text-surface/80' : 'text-ink-2'}>
                  ({share}%){guests > 0 && `, plus ${guests} not on the club list yet`}
                </span>
              </p>
              <div
                className={`h-2.5 overflow-hidden rounded-full ${live ? 'bg-surface/20' : 'bg-accent-soft'}`}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={share}
                aria-label="Share of members here"
              >
                <div
                  className={`meter-fill h-full rounded-full transition-[width] duration-700 ease-out ${live ? 'bg-surface' : 'bg-accent'}`}
                  style={{ width: `${share}%` }}
                />
              </div>
            </>
          )}
          <p className={`flex flex-wrap gap-x-4 gap-y-1 text-sm ${live ? 'text-surface/80' : 'text-ink-3'}`}>
            <span>{byMethod('scan')} scanned an ID</span>
            <span>{byMethod('name')} typed their name</span>
            <span>{byMethod('manual')} added by an officer</span>
          </p>
          {live && <p className="text-sm font-medium">This page updates by itself as students scan in.</p>}
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="here-title" className={`${panel} rise overflow-hidden`} style={{ '--i': 2 } as React.CSSProperties}>
          <h2 id="here-title" className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3 font-semibold sm:px-5">
            Who came
            <span className="text-sm font-normal text-ink-3">{live ? 'Newest first' : 'In order of arrival'}</span>
          </h2>
          <AttendanceList
            slug={slug}
            meetingId={meeting.id}
            live={live}
            // Only what the list shows. ID numbers stay on the server. While
            // live, newest first so arrivals land where you're looking.
            rows={(live ? [...rows].reverse() : rows).map(({ checkin_id, first_name, last_name, grade, checked_in_at, method }) => ({
              checkin_id,
              first_name,
              last_name,
              grade,
              checked_in_at,
              method,
            }))}
          />
        </section>

        <div className="rise" style={{ '--i': 3 } as React.CSSProperties}>
          <AddStudent slug={slug} meetingId={meeting.id} candidates={absent} />
        </div>
      </div>
    </div>
  );
}
