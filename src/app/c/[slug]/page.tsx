import Link from 'next/link';
import { requireOfficer } from '@/lib/auth';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { loadClubStats } from '@/lib/clubData';
import { clubOverview } from '@/lib/members';
import { turnoutByMeeting } from '@/lib/stats';
import { defaultMeetingTitle } from '@/lib/meetings';
import { Avatar, Pill, btn, panel } from '@/components/ui';
import { TurnoutChart } from './TurnoutChart';
import { StartMeetingForm } from './StartMeetingForm';
import { SetupChecklist, type SetupStep } from './SetupChecklist';
import { resumeKiosk, startMeeting } from './actions';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

type RecentMeeting = {
  id: string;
  title: string;
  kind: 'meeting' | 'event';
  opened_at: string;
  closed_at: string | null;
  checkins: { count: number }[];
};

const tz = { timeZone: SCHOOL_TIME_ZONE } as const;
const monthFmt = new Intl.DateTimeFormat('en-US', { ...tz, month: 'short' });
const dayFmt = new Intl.DateTimeFormat('en-US', { ...tz, day: 'numeric' });
const weekdayFmt = new Intl.DateTimeFormat('en-US', { ...tz, weekday: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-US', { ...tz, hour: 'numeric', minute: '2-digit' });

export default async function ClubHomePage({ params }: PageProps<'/c/[slug]'>) {
  const { slug } = await params;
  const { supabase, club, role } = await requireOfficer(slug);

  const [{ data: recent }, { data: pinRow }, { count: officerCount }, stats] = await Promise.all([
    supabase
      .from('meetings')
      .select('id, title, kind, opened_at, closed_at, checkins(count)')
      .eq('club_id', club.id)
      .order('opened_at', { ascending: false })
      .limit(8)
      .returns<RecentMeeting[]>(),
    supabase.from('clubs').select('kiosk_pin_hash').eq('id', club.id).single(),
    supabase.from('club_officers').select('email', { count: 'exact', head: true }).eq('club_id', club.id),
    loadClubStats(supabase, club.id),
  ]);

  const { rows, meetings, checkins } = stats;
  const open = recent?.find((m) => !m.closed_at) ?? null;
  const overview = clubOverview(rows.length, meetings, checkins);
  const points = turnoutByMeeting(meetings, checkins);
  const hasPin = Boolean(pinRow?.kiosk_pin_hash);
  const slipping = rows
    .filter((r) => r.slipping)
    .sort((a, b) => b.missStreak - a.missStreak)
    .slice(0, 5);
  const slippingTotal = rows.filter((r) => r.slipping).length;
  const maxCount = Math.max(1, ...(recent ?? []).map((m) => m.checkins[0]?.count ?? 0));

  const steps: SetupStep[] = [
    {
      id: 'pin',
      title: 'Set a kiosk PIN',
      body: 'Officers type it to leave the kiosk, so a student at the laptop can’t open the member list.',
      done: hasPin,
      action: role === 'advisor' ? { href: `/c/${slug}/settings#pin`, label: 'Set the PIN' } : undefined,
    },
    {
      id: 'officers',
      title: 'Add your officers',
      body: 'Anyone on the list can sign in with their school email and run check-in.',
      done: (officerCount ?? 0) > 1,
      action: role === 'advisor' ? { href: `/c/${slug}/settings#officers`, label: 'Add officers' } : undefined,
    },
    {
      id: 'roster',
      title: 'Upload a roster',
      body: 'Students on it are known on their first scan. Skip it and they type their name once at the kiosk.',
      done: rows.length > 0,
      optional: true,
      action: { href: `/c/${slug}/members#roster`, label: 'Upload a CSV' },
    },
    {
      id: 'meeting',
      title: 'Run your first meeting',
      body: 'Plug in the scanner, start a meeting, and students scan in at the door.',
      done: meetings.length > 0,
      action: { href: '#start', label: 'Start one' },
    },
  ];
  if (role === 'officer' && !hasPin) steps[0].body += ' Ask your advisor to set one.';
  const setupDone = steps.every((s) => s.done || s.optional);

  const stat = (id: string, label: string, value: string, note: string) => (
    <div data-testid={`tile-${id}`} className="min-w-0 flex-1 px-5 py-4 first:pl-0">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-0.5 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-0.5 truncate text-xs text-ink-3">{note}</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-3xl font-semibold">{club.name}</h1>
          <p className="mt-1.5 text-ink-2">
            You&apos;re {role === 'advisor' ? 'an advisor' : 'an officer'} here.{' '}
            {overview.meetingsHeld > 0
              ? `${overview.members} members, ${overview.meetingsHeld} meetings so far.`
              : 'No meetings yet. New students sign up at the door the first time they scan.'}
          </p>
        </div>
      </div>

      {open && (
        <section className="animate-fade-up flex flex-wrap items-center justify-between gap-4 rounded-xl border border-go/30 bg-go-soft px-6 py-4">
          <div className="flex items-center gap-4">
            <span className="live-dot size-3 shrink-0 rounded-full bg-go" aria-hidden />
            <div>
              <p className="text-sm font-medium text-go-ink">Meeting in progress</p>
              <p className="text-lg font-semibold">
                {open.title}
                <span className="ml-3 text-base font-normal text-ink-2">
                  {open.checkins[0]?.count ?? 0} checked in since {timeFmt.format(new Date(open.opened_at))}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/c/${slug}/meetings/${open.id}`} className={btn.ghost}>
              See the list
            </Link>
            <form action={resumeKiosk.bind(null, slug, open.id)}>
              <button className={`${btn.primary} bg-go hover:bg-go-ink`}>Open kiosk</button>
            </form>
          </div>
        </section>
      )}

      {!setupDone && <SetupChecklist steps={steps} />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="turnout-title" className={`${panel} px-6 pt-5 pb-4`}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="turnout-title" className="font-semibold">
                Turnout
              </h2>
              <p className="text-sm text-ink-3">Check-ins per meeting, last 12</p>
            </div>
            <div className="mt-2 flex divide-x divide-line border-b border-line">
              {stat('members', 'Members', String(overview.members), 'on the club list')}
              {stat('meetings', 'Meetings held', String(overview.meetingsHeld), 'events not counted')}
              {stat(
                'turnout',
                'Average turnout',
                overview.avgTurnout === null ? '–' : String(overview.avgTurnout),
                overview.avgTurnout === null ? 'after your first meeting' : 'per meeting',
              )}
            </div>
            <div className="mt-5">
              <TurnoutChart points={points} slug={slug} average={overview.avgTurnout} />
            </div>
          </section>

          <section aria-labelledby="recent-title">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="recent-title" className="font-semibold">
                Recent meetings
              </h2>
              {recent && recent.length > 0 && <p className="text-sm text-ink-3">Open one for the list and CSV</p>}
            </div>
            {!recent?.length ? (
              <div className={`${panel} px-6 py-10 text-center`}>
                <p className="font-medium">No meetings yet</p>
                <p className="mt-1 text-sm text-ink-2">
                  Each meeting you run shows up here with who came and a CSV for your advisor.
                </p>
              </div>
            ) : (
              <ul className={`${panel} divide-y divide-line overflow-hidden`}>
                {recent.map((m) => {
                  const n = m.checkins[0]?.count ?? 0;
                  const when = new Date(m.opened_at);
                  return (
                    <li key={m.id}>
                      <Link
                        href={`/c/${slug}/meetings/${m.id}`}
                        className="group grid grid-cols-[3rem_minmax(0,1fr)_8rem] items-center gap-4 px-5 py-3 transition-colors hover:bg-sunken"
                      >
                        <span className="text-center leading-none" aria-hidden>
                          <span className="block text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{monthFmt.format(when)}</span>
                          <span className="mt-0.5 block text-xl font-semibold tabular-nums">{dayFmt.format(when)}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="truncate font-medium">{m.title}</span>
                            {m.kind === 'event' && <Pill tone="event">Event</Pill>}
                            {!m.closed_at && <Pill tone="go">Live</Pill>}
                          </span>
                          <span className="block text-sm text-ink-3">
                            {weekdayFmt.format(when)} · {timeFmt.format(when)}
                          </span>
                        </span>
                        <span className="flex items-center justify-end gap-3">
                          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-sunken" aria-hidden>
                            <span
                              className={`block h-full rounded-full ${m.kind === 'event' ? 'bg-event' : 'bg-accent'}`}
                              style={{ width: `${(n / maxCount) * 100}%` }}
                            />
                          </span>
                          <span className="w-8 text-right font-semibold tabular-nums">{n}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20">
          <section id="start" aria-labelledby="start-title" className={`${panel} scroll-mt-24 p-6 shadow-raised`}>
            <h2 id="start-title" className="text-lg font-semibold tracking-tight">
              {open ? 'Start another meeting' : 'Start a meeting'}
            </h2>
            <div className="mt-4">
              <StartMeetingForm
                action={startMeeting.bind(null, slug)}
                placeholder={defaultMeetingTitle(new Date())}
                needsPin={!hasPin}
                openTitle={open?.title ?? null}
              />
            </div>
          </section>

          <section aria-labelledby="slipping-title" className={`${panel} p-6`}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="slipping-title" className="font-semibold">
                Check in on
              </h2>
              {slippingTotal > 0 && <Pill tone="stop">{slippingTotal} slipping</Pill>}
            </div>
            {slipping.length === 0 ? (
              <p className="mt-2 text-sm text-ink-2">
                {overview.meetingsHeld < 3
                  ? 'After a few meetings, members who miss 3 in a row show up here.'
                  : 'Nobody has missed 3 meetings in a row. Nice.'}
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-ink-2">Missed 3 or more meetings in a row.</p>
                <ul className="mt-3 space-y-2.5">
                  {slipping.map((r) => (
                    <li key={r.student_id} className="flex items-center gap-3">
                      <Avatar name={`${r.first_name} ${r.last_name}`} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">
                        {r.first_name} {r.last_name}
                      </span>
                      <span className="text-sm text-stop-ink tabular-nums">missed {r.missStreak}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/c/${slug}/members?show=slipping`}
                  className="mt-4 inline-flex text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
                >
                  See everyone who&apos;s slipping →
                </Link>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
