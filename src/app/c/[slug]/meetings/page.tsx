import Link from 'next/link';
import { requireOfficer } from '@/lib/auth';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { loadClubStats } from '@/lib/clubData';
import { btn, panel } from '@/components/ui';
import { MeetingList, toMeetingItems, type MeetingListItem } from '../MeetingList';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

const monthYear = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, month: 'long', year: 'numeric' });

// Every meeting the club has run, newest first, grouped by month.
export default async function MeetingsPage({ params }: PageProps<'/c/[slug]/meetings'>) {
  const { slug } = await params;
  const { supabase, club } = await requireOfficer(slug);
  const { rows, meetings, checkins } = await loadClubStats(supabase, club.id);
  const names = new Map(rows.map((r) => [r.student_id, `${r.first_name} ${r.last_name}`]));
  const items = toMeetingItems(meetings, checkins, names);
  const total = items.reduce((n, m) => n + m.count, 0);

  const groups: { label: string; items: MeetingListItem[] }[] = [];
  for (const m of items) {
    const label = monthYear.format(new Date(m.opened_at));
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] });
    groups.at(-1)!.items.push(m);
  }

  return (
    <div className="space-y-8">
      <div className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-3xl font-semibold">Meetings</h1>
          <p className="mt-1.5 text-ink-2">
            {items.length === 0
              ? 'Every meeting you run shows up here.'
              : `${items.length} ${items.length === 1 ? 'meeting' : 'meetings'}, ${total} check-ins in all. Open one for the list and CSV.`}
          </p>
        </div>
        <Link href={`/c/${slug}#start`} className={btn.primary}>
          Start a meeting
        </Link>
      </div>

      {items.length === 0 ? (
        <div className={`${panel} px-6 py-14 text-center`}>
          <p className="font-medium">No meetings yet</p>
          <p className="mt-1 text-sm text-ink-2">Start one from Overview. Students scan in, and it shows up here with who came.</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.label} aria-label={g.label}>
            <h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold text-ink-2">
              {g.label}
              <span className="font-normal text-ink-3 tabular-nums">{g.items.length}</span>
            </h2>
            <MeetingList slug={slug} meetings={g.items} members={rows.length} />
          </section>
        ))
      )}
    </div>
  );
}
