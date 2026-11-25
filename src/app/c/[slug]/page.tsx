import Link from 'next/link';
import { requireOfficer } from '@/lib/auth';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { loadClubStats } from '@/lib/clubData';
import { clubOverview } from '@/lib/members';
import { turnoutByMeeting } from '@/lib/stats';
import { TurnoutChart } from './TurnoutChart';
import { defaultMeetingTitle } from '@/lib/meetings';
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

const day = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric' });

export default async function ClubHomePage({ params }: PageProps<'/c/[slug]'>) {
  const { slug } = await params;
  const { supabase, club } = await requireOfficer(slug);

  const { data: open } = await supabase
    .from('meetings')
    .select('id, title')
    .eq('club_id', club.id)
    .is('closed_at', null)
    .maybeSingle();

  const { data: recent } = await supabase
    .from('meetings')
    .select('id, title, kind, opened_at, closed_at, checkins(count)')
    .eq('club_id', club.id)
    .order('opened_at', { ascending: false })
    .limit(10)
    .returns<RecentMeeting[]>();

  const { rows, meetings, checkins } = await loadClubStats(supabase, club.id);
  const overview = clubOverview(rows.length, meetings, checkins);
  const tiles = [
    { id: 'members', label: 'Members', value: String(overview.members) },
    { id: 'meetings', label: 'Meetings held', value: String(overview.meetingsHeld) },
    { id: 'turnout', label: 'Average turnout', value: overview.avgTurnout === null ? '–' : String(overview.avgTurnout) },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">{club.name}</h1>

      {open ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-green-200 bg-green-50 p-5">
          <div>
            <p className="text-sm text-green-800">Meeting in progress</p>
            <p className="text-lg font-medium">{open.title}</p>
          </div>
          <form action={resumeKiosk.bind(null, slug, open.id)}>
            <button className="rounded-lg bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800">
              Open kiosk
            </button>
          </form>
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.id} data-testid={`tile-${t.id}`} className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-sm text-zinc-500">{t.label}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{t.value}</p>
          </div>
        ))}
      </section>

      <TurnoutChart points={turnoutByMeeting(meetings, checkins)} />

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <form action={startMeeting.bind(null, slug)} className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label htmlFor="title" className="block text-sm font-medium">
              Title
            </label>
            <input
              id="title"
              name="title"
              placeholder={defaultMeetingTitle(new Date())}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="kind" className="block text-sm font-medium">
              Type
            </label>
            <select id="kind" name="kind" className="mt-1 rounded-lg border border-zinc-300 px-3 py-2">
              <option value="meeting">Meeting</option>
              <option value="event">Event</option>
            </select>
          </div>
          <button className="rounded-lg bg-zinc-900 px-5 py-2 font-medium text-white hover:bg-zinc-700">
            Start meeting
          </button>
        </form>
        {open && (
          <p className="mt-3 text-sm text-zinc-500">Starting a new meeting ends &ldquo;{open.title}&rdquo; first.</p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-medium">Recent meetings</h2>
        {!recent?.length ? (
          <p className="mt-3 text-zinc-500">No meetings yet. Start one above.</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
            {recent.map((m) => (
              <li key={m.id}>
                <Link href={`/c/${slug}/meetings/${m.id}`} className="flex items-center justify-between px-5 py-3 hover:bg-zinc-50">
                  <span>
                    <span className="font-medium">{m.title}</span>
                    <span className="ml-3 text-sm text-zinc-500">{day.format(new Date(m.opened_at))}</span>
                    {m.kind === 'event' && (
                      <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-900">Event</span>
                    )}
                    {!m.closed_at && (
                      <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-900">Open</span>
                    )}
                  </span>
                  <span className="tabular-nums text-zinc-600">{m.checkins[0]?.count ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
