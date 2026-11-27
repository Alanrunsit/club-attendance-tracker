import Link from 'next/link';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { AvatarStack, Pill, panel } from '@/components/ui';

export type MeetingListItem = {
  id: string;
  title: string;
  kind: 'meeting' | 'event';
  opened_at: string;
  closed_at: string | null;
  count: number;
  names: string[]; // a few of the people who came, for the faces
};

const tz = { timeZone: SCHOOL_TIME_ZONE } as const;
const monthFmt = new Intl.DateTimeFormat('en-US', { ...tz, month: 'short' });
const dayFmt = new Intl.DateTimeFormat('en-US', { ...tz, day: 'numeric' });
const weekdayFmt = new Intl.DateTimeFormat('en-US', { ...tz, weekday: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-US', { ...tz, hour: 'numeric', minute: '2-digit' });

// Meetings as rows: date tile, title, who came, and a count with a bar sized
// against the busiest meeting shown.
export function MeetingList({ slug, meetings, members }: { slug: string; meetings: MeetingListItem[]; members: number }) {
  const max = Math.max(1, members, ...meetings.map((m) => m.count));
  return (
    <ul className={`${panel} divide-y divide-line overflow-hidden`}>
      {meetings.map((m, i) => {
        const when = new Date(m.opened_at);
        const live = !m.closed_at;
        return (
          <li key={m.id} className="rise" style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
            <Link
              href={`/c/${slug}/meetings/${m.id}`}
              className="group grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-sunken/70 active:bg-sunken sm:grid-cols-[3rem_minmax(0,1fr)_auto_auto] sm:gap-4 sm:px-5"
            >
              <span
                className={`flex flex-col items-center justify-center rounded-lg py-1.5 leading-none ${
                  live ? 'bg-go text-surface' : 'bg-sunken text-ink'
                }`}
                aria-hidden
              >
                <span className={`text-[10px] font-semibold tracking-wide uppercase ${live ? 'text-surface/80' : 'text-ink-3'}`}>
                  {monthFmt.format(when)}
                </span>
                <span className="mt-0.5 text-lg font-semibold tabular-nums">{dayFmt.format(when)}</span>
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium">{m.title}</span>
                  {m.kind === 'event' && <Pill tone="event">Event</Pill>}
                  {live && (
                    <Pill tone="go">
                      <span className="live-dot size-1.5 rounded-full bg-go" aria-hidden /> Live
                    </Pill>
                  )}
                </span>
                <span className="block text-sm text-ink-3">
                  {weekdayFmt.format(when)} · {timeFmt.format(when)}
                </span>
              </span>
              <span className="hidden sm:block">
                {m.names.length > 0 && <AvatarStack names={m.names} total={m.count} max={4} size="size-7 text-[10px]" />}
              </span>
              <span className="flex items-center justify-end gap-3">
                <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-sunken md:block" aria-hidden>
                  <span
                    className={`meter-fill block h-full rounded-full ${live ? 'bg-go' : m.kind === 'event' ? 'bg-event' : 'bg-accent'}`}
                    style={{ width: `${(m.count / max) * 100}%` }}
                  />
                </span>
                <span className="min-w-8 text-right">
                  <span className="block text-lg leading-tight font-semibold tabular-nums">{m.count}</span>
                  <span className="sr-only">checked in</span>
                </span>
                <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink">
                  ›
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Builds list rows from the club stats: counts per meeting and a few names of
// people who came (members only; guests have no name in the member list).
export function toMeetingItems(
  meetings: { id: string; title: string; kind: 'meeting' | 'event'; opened_at: string; closed_at: string | null }[],
  checkins: { meeting_id: string; student_id: string }[],
  names: Map<string, string>,
): MeetingListItem[] {
  const byMeeting = new Map<string, { count: number; names: string[] }>();
  for (const c of checkins) {
    const e = byMeeting.get(c.meeting_id) ?? { count: 0, names: [] };
    e.count++;
    const n = names.get(c.student_id);
    if (n && e.names.length < 4) e.names.push(n);
    byMeeting.set(c.meeting_id, e);
  }
  return [...meetings]
    .sort((a, b) => b.opened_at.localeCompare(a.opened_at))
    .map((m) => ({ ...m, count: byMeeting.get(m.id)?.count ?? 0, names: byMeeting.get(m.id)?.names ?? [] }));
}
