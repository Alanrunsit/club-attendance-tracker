'use client';

import { useState } from 'react';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { normalizeName } from '@/lib/normalize';
import { sortMemberRows, type Mark, type MemberTableRow, type SortDir, type SortKey } from '@/lib/members';
import { Avatar, field, panel } from '@/components/ui';

const COLUMNS: { key: SortKey | null; label: string; short?: string; firstDir: SortDir; className: string }[] = [
  { key: 'name', label: 'Name', firstDir: 'asc', className: 'pl-4 sm:pl-5' },
  { key: 'grade', label: 'Grade', firstDir: 'asc', className: 'hidden sm:table-cell' },
  { key: null, label: 'Last 8 meetings', firstDir: 'desc', className: 'hidden md:table-cell' },
  { key: 'pct', label: 'Attendance', firstDir: 'desc', className: '' },
  { key: 'attended', label: 'Attended', firstDir: 'desc', className: 'hidden lg:table-cell' },
  { key: 'lastSeen', label: 'Last seen', firstDir: 'desc', className: 'hidden sm:table-cell' },
  { key: 'missStreak', label: 'Missed in a row', short: 'Missed', firstDir: 'desc', className: 'pr-4 sm:pr-5' },
];

const date = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, month: 'short', day: 'numeric' });

type HistoryMeeting = { id: string; title: string; date: string };

export function MembersTable({
  rows,
  history,
  historyMeetings,
  initialFilter,
}: {
  rows: MemberTableRow[];
  history: Record<string, Mark[]>;
  historyMeetings: HistoryMeeting[];
  initialFilter: 'all' | 'slipping';
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'missStreak', dir: 'desc' });
  const [filter, setFilter] = useState(initialFilter);
  const [query, setQuery] = useState('');
  const slippingCount = rows.filter((r) => r.slipping).length;

  if (rows.length === 0) {
    return (
      <div className={`${panel} px-6 py-14 text-center`}>
        <p className="font-medium">No members yet</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">
          Members show up after their first check-in. To have students recognized on their very first scan, upload a
          roster below.
        </p>
      </div>
    );
  }

  const q = normalizeName(query);
  const visible = sortMemberRows(rows, sort.key, sort.dir).filter(
    (r) => (filter === 'all' || r.slipping) && (!q || normalizeName(`${r.first_name} ${r.last_name}`).includes(q)),
  );

  return (
    <section aria-label="Member attendance" className={`${panel} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex rounded-lg bg-sunken p-1 text-sm" role="group" aria-label="Show">
          {[
            { id: 'all' as const, label: 'Everyone', n: rows.length },
            { id: 'slipping' as const, label: 'Slipping', n: slippingCount },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                filter === f.id ? 'bg-surface text-ink shadow-raised' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {f.label}
              <span className={`tabular-nums ${f.id === 'slipping' && f.n > 0 ? 'text-stop-ink' : 'text-ink-3'}`}>{f.n}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a member"
          aria-label="Find a member"
          className={`${field} py-1.5 text-sm sm:max-w-60`}
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="text-xs tracking-wide text-ink-3 uppercase">
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.label}
                  className={`px-3 py-2.5 font-medium whitespace-nowrap ${c.className}`}
                  aria-sort={c.key && sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {c.key ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSort((s) =>
                          s.key === c.key
                            ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
                            : { key: c.key!, dir: c.firstDir },
                        )
                      }
                      className={`inline-flex items-center gap-1 uppercase transition-colors hover:text-ink ${sort.key === c.key ? 'text-ink' : ''}`}
                    >
                      {c.short ? (
                        <>
                          <span className="sm:hidden">{c.short}</span>
                          <span className="hidden sm:inline">{c.label}</span>
                        </>
                      ) : (
                        c.label
                      )}
                      <span aria-hidden className={sort.key === c.key ? '' : 'invisible'}>
                        {sort.dir === 'asc' ? '↑' : '↓'}
                      </span>
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.student_id} className="border-t border-line transition-colors hover:bg-sunken/60">
                <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                  <span className="flex items-center gap-3">
                    <Avatar name={`${r.first_name} ${r.last_name}`} />
                    <span className="font-medium sm:whitespace-nowrap">
                      {r.first_name} {r.last_name}
                    </span>
                    {r.slipping && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-stop-soft px-2 py-0.5 text-xs font-semibold text-stop-ink">
                        <svg viewBox="0 0 12 12" aria-hidden className="size-3">
                          <path d="M2 3.5l3.5 4 2-2L10 9m0 0V6m0 3H7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span className="sr-only sm:not-sr-only">Slipping</span>
                      </span>
                    )}
                  </span>
                </td>
                <td className="hidden px-3 py-2.5 text-ink-2 tabular-nums sm:table-cell">{r.grade ?? 'Guest'}</td>
                <td className="hidden px-3 py-2.5 md:table-cell">
                  <Dots marks={history[r.student_id] ?? []} meetings={historyMeetings} slipping={r.slipping} />
                </td>
                <td className="px-3 py-2.5">
                  <span className="flex items-center gap-2.5">
                    <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-sunken sm:block" aria-hidden>
                      {r.pct !== null && (
                        <span
                          className={`meter-fill block h-full rounded-full ${r.slipping ? 'bg-stop' : 'bg-accent'}`}
                          style={{ width: `${r.pct}%` }}
                        />
                      )}
                    </span>
                    <span className="w-10 text-sm font-medium tabular-nums">{r.pct === null ? '–' : `${r.pct}%`}</span>
                  </span>
                </td>
                <td className="hidden px-3 py-2.5 text-ink-2 tabular-nums lg:table-cell">{r.attended}</td>
                <td className="hidden px-3 py-2.5 whitespace-nowrap text-ink-2 sm:table-cell">
                  {r.lastSeen ? date.format(new Date(r.lastSeen)) : 'Never'}
                </td>
                <td className={`py-2.5 pr-4 pl-3 tabular-nums sm:pr-5 ${r.slipping ? 'font-semibold text-stop-ink' : 'text-ink-2'}`}>
                  {r.missStreak}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && (
          <p className="border-t border-line px-5 py-10 text-center text-sm text-ink-2">
            {q ? `No members match “${query.trim()}”.` : 'Nobody is slipping. Everyone came to at least one of the last 3 meetings.'}
          </p>
        )}
      </div>
    </section>
  );
}

// One dot per recent meeting, oldest first. Filled = came, ring = missed,
// faint dash = before they joined. A slipping streak shows in red.
function Dots({ marks, meetings, slipping }: { marks: Mark[]; meetings: HistoryMeeting[]; slipping: boolean }) {
  let streakStart = marks.length;
  while (streakStart > 0 && marks[streakStart - 1] === 'missed') streakStart--;
  const here = marks.filter((m) => m === 'here').length;
  const counted = marks.filter((m) => m !== 'none').length;
  return (
    <span className="flex items-center gap-1" aria-label={`Came to ${here} of the last ${counted} meetings`} role="img">
      {marks.map((m, i) => {
        const meeting = meetings[i];
        const tip = meeting ? `${meeting.title}: ${m === 'here' ? 'came' : m === 'missed' ? 'missed' : 'not a member yet'}` : '';
        const inStreak = slipping && i >= streakStart;
        return (
          <span
            key={meeting?.id ?? i}
            title={tip}
            className={`size-2.5 rounded-full ${
              m === 'here'
                ? 'bg-accent'
                : m === 'missed'
                  ? inStreak
                    ? 'border-[1.5px] border-stop bg-stop-soft'
                    : 'border-[1.5px] border-line-strong'
                  : 'mx-[3px] h-0.5 w-1 rounded-none bg-line-strong'
            }`}
          />
        );
      })}
    </span>
  );
}
