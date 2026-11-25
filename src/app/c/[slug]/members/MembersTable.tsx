'use client';

import { useState } from 'react';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { sortMemberRows, type MemberTableRow, type SortDir, type SortKey } from '@/lib/members';

const COLUMNS: { key: SortKey; label: string; firstDir: SortDir }[] = [
  { key: 'name', label: 'Name', firstDir: 'asc' },
  { key: 'grade', label: 'Grade', firstDir: 'asc' },
  { key: 'attended', label: 'Attended', firstDir: 'desc' },
  { key: 'pct', label: 'Attendance %', firstDir: 'desc' },
  { key: 'lastSeen', label: 'Last seen', firstDir: 'desc' },
  { key: 'missStreak', label: 'Missed in a row', firstDir: 'desc' },
];

const date = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, month: 'short', day: 'numeric' });

export function MembersTable({ rows }: { rows: MemberTableRow[] }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'missStreak', dir: 'desc' });
  const sorted = sortMemberRows(rows, sort.key, sort.dir);

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-zinc-200 bg-white px-5 py-8 text-center text-zinc-500">
        No members yet. They show up after their first check-in, or upload a roster below.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="w-full text-left">
        <thead className="text-sm text-zinc-500">
          <tr>
            {COLUMNS.map((c) => (
              <th
                key={c.key}
                className="px-4 py-2 font-medium"
                aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
              >
                <button
                  type="button"
                  onClick={() =>
                    setSort((s) =>
                      s.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: c.firstDir },
                    )
                  }
                  className="hover:text-zinc-900"
                >
                  {c.label}
                  {sort.key === c.key && (sort.dir === 'asc' ? ' ↑' : ' ↓')}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.student_id} className="border-t border-zinc-100">
              <td className="px-4 py-2.5">
                {r.first_name} {r.last_name}
                {r.slipping && (
                  <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">Slipping</span>
                )}
              </td>
              <td className="px-4 py-2.5 text-zinc-600">{r.grade ?? 'Guest'}</td>
              <td className="px-4 py-2.5 tabular-nums">{r.attended}</td>
              <td className="px-4 py-2.5 tabular-nums">{r.pct === null ? '–' : `${r.pct}%`}</td>
              <td className="px-4 py-2.5 text-zinc-600">{r.lastSeen ? date.format(new Date(r.lastSeen)) : 'Never'}</td>
              <td className="px-4 py-2.5 tabular-nums">{r.missStreak}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
