import Link from 'next/link';
import { requireOfficer, requireUser } from '@/lib/auth';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { loadClubStats } from '@/lib/clubData';
import { clubOverview } from '@/lib/members';
import { turnoutByMeeting } from '@/lib/stats';
import { defaultMeetingTitle } from '@/lib/meetings';
import { Avatar, AvatarStack, DrawnCheck, Pill, panel } from '@/components/ui';
import { TurnoutChart } from './TurnoutChart';
import { StartMeetingForm } from './StartMeetingForm';
import { SetupChecklist, type SetupStep } from './SetupChecklist';
import { LiveMeeting, type LiveArrival } from './LiveMeeting';
import { MeetingList, toMeetingItems } from './MeetingList';
import { resumeKiosk, startMeeting } from './actions';

const tz = { timeZone: SCHOOL_TIME_ZONE } as const;
const timeFmt = new Intl.DateTimeFormat('en-US', { ...tz, hour: 'numeric', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('en-US', { ...tz, weekday: 'short', month: 'short', day: 'numeric' });

type RecentJoin = { students: { id: string; first_name: string; last_name: string } | null };

const RECENT = 5;
const JUST_ENDED_MS = 10 * 60_000; // how long the hero shows the wrap-up card

// The page renders per request, so "now" is the request time.
function endedRecently(closedAt: string | null | undefined): boolean {
  return Boolean(closedAt && Date.now() - Date.parse(closedAt) < JUST_ENDED_MS);
}

export default async function ClubHomePage({ params }: PageProps<'/c/[slug]'>) {
  const { slug } = await params;
  // One parallel batch, started alongside the officer check: each Supabase
  // request is a ~100ms round trip. Everything is keyed by slug, and row-level
  // security limits it to clubs you run.
  const { supabase } = await requireUser();
  const [{ club, role }, { data: pinRow }, { count: officerCount }, stats, { data: recentRows }] = await Promise.all([
    requireOfficer(slug),
    supabase.from('clubs').select('kiosk_pin_hash').eq('slug', slug).maybeSingle(),
    supabase.from('club_officers').select('email, clubs!inner()', { count: 'exact', head: true }).eq('clubs.slug', slug),
    loadClubStats(supabase, slug),
    // The live panel starts with the same arrivals the kiosk shows.
    supabase
      .from('checkins')
      .select('students(id, first_name, last_name), meetings!inner(clubs!inner())')
      .is('meetings.closed_at', null)
      .eq('meetings.clubs.slug', slug)
      .order('checked_in_at', { ascending: false })
      .limit(6)
      .returns<RecentJoin[]>(),
  ]);

  const { rows, meetings, checkins } = stats;
  const names = new Map(rows.map((r) => [r.student_id, `${r.first_name} ${r.last_name}`]));
  const items = toMeetingItems(meetings, checkins, names);
  const open = items.find((m) => !m.closed_at) ?? null;
  const lastClosed = items.find((m) => m.closed_at) ?? null;
  const overview = clubOverview(rows.length, meetings, checkins);
  const points = turnoutByMeeting(meetings, checkins);
  const hasPin = Boolean(pinRow?.kiosk_pin_hash);
  const slippingAll = rows.filter((r) => r.slipping).sort((a, b) => b.missStreak - a.missStreak);
  const slipping = slippingAll.slice(0, 5);

  const liveRecent: LiveArrival[] = open
    ? (recentRows ?? [])
        .map((c) => c.students)
        .filter((s): s is NonNullable<RecentJoin['students']> => Boolean(s))
        .map((s) => ({ id: s.id, first: s.first_name, last: s.last_name }))
    : [];

  const steps: SetupStep[] = [
    {
      id: 'pin',
      title: 'Kiosk PIN',
      body: 'Set a PIN so only officers can leave the kiosk.',
      done: hasPin,
      action: role === 'advisor' ? { href: `/c/${slug}/settings#pin`, label: 'Set the PIN' } : undefined,
    },
    {
      id: 'officers',
      title: 'Officers',
      body: 'Add your officers so they can sign in and run check-in.',
      done: (officerCount ?? 0) > 1,
      action: role === 'advisor' ? { href: `/c/${slug}/settings#officers`, label: 'Add officers' } : undefined,
    },
    {
      id: 'roster',
      title: 'Roster',
      body: 'Optional: upload a roster so students are known on their first scan.',
      done: rows.length > 0,
      optional: true,
      action: { href: `/c/${slug}/members#roster`, label: 'Upload a CSV' },
    },
    {
      id: 'meeting',
      title: 'First meeting',
      body: 'Plug in the scanner and start a meeting above.',
      done: meetings.length > 0,
    },
  ];
  if (role === 'officer' && !hasPin) steps[0].body = 'Ask your advisor to set a kiosk PIN so only officers can leave the kiosk.';
  const setupDone = steps.every((s) => s.done || s.optional);

  const justEnded = endedRecently(lastClosed?.closed_at);
  const vsAvg =
    lastClosed && lastClosed.kind === 'meeting' && overview.avgTurnout !== null
      ? Math.round((lastClosed.count - overview.avgTurnout) * 10) / 10
      : null;

  const stat = (id: string, label: string, value: string, note: string, i: number) => (
    <div data-testid={`tile-${id}`} className="flex items-baseline justify-between gap-3 px-5 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="truncate text-xs text-ink-3">{note}</p>
      </div>
      <p className="overflow-hidden text-3xl font-semibold tracking-tight tabular-nums">
        <span className="tick-in inline-block" style={{ animationDelay: `${120 + i * 80}ms` }}>
          {value}
        </span>
      </p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="rise" style={{ '--i': 0 } as React.CSSProperties}>
        <h1 className="display text-3xl font-semibold">{club.name}</h1>
        <p className="mt-1.5 text-ink-2">
          You&apos;re {role === 'advisor' ? 'an advisor' : 'an officer'} here.{' '}
          {overview.meetingsHeld > 0
            ? `${overview.members} members, ${overview.meetingsHeld} meetings so far.`
            : 'New students sign up at the door the first time they scan.'}
        </p>
      </div>

      <div className="rise" style={{ '--i': 1 } as React.CSSProperties}>
        {open ? (
          <>
            <LiveMeeting
              key={open.id}
              slug={slug}
              meeting={{ id: open.id, title: open.title }}
              sinceLabel={timeFmt.format(new Date(open.opened_at))}
              initialCount={open.count}
              initialRecent={liveRecent}
              members={rows.length}
              resume={resumeKiosk.bind(null, slug, open.id)}
            />
            <details className="group mt-3">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md px-1 text-sm text-ink-2 transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="transition-transform duration-200 group-open:rotate-90">
                  ›
                </span>
                Start a different meeting instead
              </summary>
              <div className="animate-fade-up mt-3 rounded-2xl bg-accent p-5 sm:p-6">
                <StartMeetingForm
                  action={startMeeting.bind(null, slug)}
                  placeholder={defaultMeetingTitle(new Date())}
                  needsPin={!hasPin}
                  openTitle={open.title}
                />
              </div>
            </details>
          </>
        ) : (
          <section
            id="start"
            aria-labelledby="start-title"
            className="relative scroll-mt-24 overflow-hidden rounded-2xl bg-accent text-surface shadow-[0_20px_50px_-24px_oklch(0.4_0.18_268/0.8)]"
          >
            <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
              <span className="scan-beam absolute inset-y-0 left-0 w-full bg-linear-to-r from-transparent via-surface/8 to-transparent" />
              <span className="absolute -right-20 -bottom-32 size-80 rounded-full bg-surface/8 blur-3xl" />
            </span>
            <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="min-w-0">
                <p className="text-sm font-semibold tracking-[0.08em] text-surface/75 uppercase">Check-in</p>
                <h2 id="start-title" className="display mt-2 text-4xl font-semibold text-balance sm:text-5xl">
                  {meetings.length === 0 ? 'Run your first meeting' : justEnded ? 'That’s a wrap.' : 'Ready for the next meeting?'}
                </h2>
                <p className="mt-3 max-w-lg text-lg text-surface/80">
                  Start it here and this laptop becomes the check-in screen. Students scan their ID at the door.
                </p>
                <div className="mt-7">
                  <StartMeetingForm
                    action={startMeeting.bind(null, slug)}
                    placeholder={defaultMeetingTitle(new Date())}
                    needsPin={!hasPin}
                    openTitle={null}
                  />
                </div>
              </div>

              {lastClosed && justEnded ? (
                <div className="animate-fade-up flex flex-col gap-4 rounded-xl bg-surface p-5 text-ink shadow-float">
                  <div className="flex items-center gap-3">
                    <DrawnCheck className="size-9" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-[0.08em] text-go-ink uppercase">Meeting ended</p>
                      <p className="truncate font-semibold">{lastClosed.title}</p>
                    </div>
                  </div>
                  <p className="flex items-baseline gap-2">
                    <span className="overflow-hidden text-5xl font-semibold tracking-tight tabular-nums">
                      <span className="tick-in inline-block" style={{ animationDelay: '200ms' }}>
                        {lastClosed.count}
                      </span>
                    </span>
                    <span className="text-ink-2">checked in</span>
                  </p>
                  {vsAvg !== null && vsAvg !== 0 && (
                    <p className="-mt-2 text-sm text-ink-2">
                      {vsAvg > 0 ? `${vsAvg} above` : `${-vsAvg} below`} your average
                    </p>
                  )}
                  <div className="mt-auto flex gap-2">
                    <Link
                      href={`/c/${slug}/meetings/${lastClosed.id}`}
                      className="flex-1 rounded-lg bg-sunken px-3 py-2 text-center text-sm font-medium transition-[background-color,transform] duration-150 hover:bg-line active:scale-[0.97]"
                    >
                      Who came
                    </Link>
                    <a
                      href={`/c/${slug}/meetings/${lastClosed.id}/export`}
                      className="flex-1 rounded-lg bg-ink px-3 py-2 text-center text-sm font-medium text-surface transition-[background-color,transform] duration-150 hover:bg-ink-2 active:scale-[0.97]"
                    >
                      Export CSV
                    </a>
                  </div>
                </div>
              ) : lastClosed ? (
                <Link
                  href={`/c/${slug}/meetings/${lastClosed.id}`}
                  className="group flex flex-col justify-between gap-5 rounded-xl bg-surface/10 p-5 ring-1 ring-surface/20 transition-[background-color,transform] duration-200 ring-inset hover:bg-surface/15 active:scale-[0.99]"
                >
                  <div>
                    <p className="text-xs font-semibold tracking-[0.08em] text-surface/70 uppercase">Last time</p>
                    <p className="mt-1.5 truncate font-semibold">{lastClosed.title}</p>
                    <p className="text-sm text-surface/70">{dateFmt.format(new Date(lastClosed.opened_at))}</p>
                  </div>
                  <div>
                    <p className="flex items-baseline gap-2">
                      <span className="text-5xl font-semibold tracking-tight tabular-nums">{lastClosed.count}</span>
                      <span className="text-surface/80">checked in</span>
                    </p>
                    {vsAvg !== null && vsAvg !== 0 && (
                      <p className="mt-1 text-sm text-surface/75">
                        {vsAvg > 0 ? `${vsAvg} above` : `${-vsAvg} below`} your average
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    {lastClosed.names.length > 0 ? (
                      <span className="[&_span]:ring-accent">
                        <AvatarStack names={lastClosed.names} total={lastClosed.count} max={4} />
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="text-sm font-medium text-surface/85 transition-transform duration-200 group-hover:translate-x-0.5">
                      Who came →
                    </span>
                  </div>
                </Link>
              ) : (
                <div className="hidden flex-col justify-center gap-3 rounded-xl bg-surface/10 p-5 text-sm text-surface/80 ring-1 ring-surface/20 ring-inset lg:flex">
                  <p className="font-semibold text-surface">How it works</p>
                  <p>1. Plug the USB scanner into this laptop.</p>
                  <p>2. Start the meeting. The screen locks to check-in.</p>
                  <p>3. Students scan their ID, or type their name.</p>
                  <p>4. Type the PIN to end it. The list and CSV are ready.</p>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {!setupDone && (
        <div className="rise" style={{ '--i': 2 } as React.CSSProperties}>
          <SetupChecklist steps={steps} />
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="recent-title" className="min-w-0 rise" style={{ '--i': 3 } as React.CSSProperties}>
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 id="recent-title" className="font-semibold">
              Recent meetings
            </h2>
            {items.length > RECENT && (
              <Link href={`/c/${slug}/meetings`} className="text-sm font-medium text-accent-ink underline-offset-4 hover:underline">
                All {items.length} meetings →
              </Link>
            )}
          </div>
          {items.length === 0 ? (
            <div className={`${panel} px-6 py-10 text-center`}>
              <p className="font-medium">No meetings yet</p>
              <p className="mt-1 text-sm text-ink-2">Each meeting you run shows up here with who came and a CSV for your advisor.</p>
            </div>
          ) : (
            <MeetingList slug={slug} meetings={items.slice(0, RECENT)} members={rows.length} />
          )}
        </section>

        <aside className="space-y-6 rise" style={{ '--i': 4 } as React.CSSProperties}>
          <section aria-label="Club numbers" className={`${panel} divide-y divide-line overflow-hidden`}>
            {stat('members', 'Members', String(overview.members), 'on the club list', 0)}
            {stat('meetings', 'Meetings held', String(overview.meetingsHeld), 'events not counted', 1)}
            {stat(
              'turnout',
              'Average turnout',
              overview.avgTurnout === null ? '–' : String(overview.avgTurnout),
              overview.avgTurnout === null ? 'after your first meeting' : 'check-ins per meeting',
              2,
            )}
          </section>

          <section aria-labelledby="slipping-title" className={`${panel} p-5`}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="slipping-title" className="font-semibold">
                Check in on
              </h2>
              {slippingAll.length > 0 && <Pill tone="stop">{slippingAll.length} slipping</Pill>}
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

      <section aria-labelledby="turnout-title" className={`${panel} rise px-5 pt-5 pb-4 sm:px-6`} style={{ '--i': 5 } as React.CSSProperties}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="turnout-title" className="font-semibold">
            Turnout
          </h2>
          <p className="text-sm text-ink-3">Check-ins per meeting, last 12. Click a column to open it.</p>
        </div>
        <div className="mt-4">
          <TurnoutChart points={points} slug={slug} average={overview.avgTurnout} />
        </div>
      </section>
    </div>
  );
}
