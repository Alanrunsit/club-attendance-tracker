'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';
import { normalizeName } from '@/lib/normalize';
import { Avatar, Pill, Spinner, field, panel } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { addManual, removeCheckin } from './actions';

type Candidate = { id: string; first_name: string; last_name: string; grade: number | null };

export type AttendanceItem = {
  checkin_id: string;
  first_name: string;
  last_name: string;
  grade: number | null;
  checked_in_at: string;
  method: 'scan' | 'name' | 'manual';
};

const SHOW = 10;
const POLL_MS = 4000;

const time = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, hour: 'numeric', minute: '2-digit' });

const METHOD: Record<AttendanceItem['method'], { tone: 'neutral' | 'wait' | 'accent'; label: string }> = {
  scan: { tone: 'neutral', label: 'scanned ID' },
  name: { tone: 'wait', label: 'typed name' },
  manual: { tone: 'accent', label: 'added by an officer' },
};

// While a meeting is open, re-read the page every few seconds so new scans
// show up without anyone pressing reload.
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [router]);
  return null;
}

// Who came. Rows that arrive after the page loaded (a scan at the kiosk, or a
// manual add) slide in with a green glow, like a check-in on the kiosk.
export function AttendanceList({
  slug,
  meetingId,
  rows,
  live,
}: {
  slug: string;
  meetingId: string;
  rows: AttendanceItem[];
  live: boolean;
}) {
  const [initial] = useState(() => new Set(rows.map((r) => r.checkin_id)));

  if (rows.length === 0) {
    return (
      <div className="px-5 py-12 text-center">
        <p className="font-medium">Nobody&apos;s checked in yet</p>
        <p className="mt-1 text-sm text-ink-2">
          {live ? 'Names appear here as students scan in at the kiosk.' : 'If people came but didn’t scan, add them from the list.'}
        </p>
      </div>
    );
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="text-xs tracking-wide text-ink-3 uppercase">
        <tr>
          <th className="px-4 py-2 font-medium sm:px-5">Name</th>
          <th className="hidden px-3 py-2 font-medium sm:table-cell">Grade</th>
          <th className="hidden px-3 py-2 font-medium sm:table-cell">Time</th>
          <th className="hidden px-3 py-2 font-medium sm:table-cell">How</th>
          <th className="px-4 py-2 sm:px-5">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr
            key={r.checkin_id}
            className={`group border-t border-line transition-colors hover:bg-sunken/60 ${initial.has(r.checkin_id) ? '' : 'row-in'}`}
          >
            <td className="px-4 py-2 sm:px-5">
              <span className="flex items-center gap-3">
                <Avatar name={`${r.first_name} ${r.last_name}`} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {r.first_name} {r.last_name}
                  </span>
                  <span className="block text-xs text-ink-3 tabular-nums sm:hidden">
                    {time.format(new Date(r.checked_in_at))} · {r.grade ? `Gr ${r.grade}` : 'Guest'} · {r.method}
                  </span>
                </span>
              </span>
            </td>
            <td className="hidden px-3 py-2 text-ink-2 tabular-nums sm:table-cell">{r.grade ?? 'Guest'}</td>
            <td className="hidden px-3 py-2 text-ink-2 tabular-nums sm:table-cell">{time.format(new Date(r.checked_in_at))}</td>
            <td className="hidden px-3 py-2 sm:table-cell">
              <Pill tone={METHOD[r.method].tone}>
                <span>{r.method}</span>
                <span className="sr-only">: {METHOD[r.method].label}</span>
              </Pill>
            </td>
            <td className="px-4 py-2 text-right sm:px-5">
              <RemoveButton slug={slug} meetingId={meetingId} checkinId={r.checkin_id} name={`${r.first_name} ${r.last_name}`} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RemoveButton(props: { slug: string; meetingId: string; checkinId: string; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error && <span className="mr-2 text-sm text-stop-ink">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Remove ${props.name} from this meeting?`)) return;
          start(async () => {
            const res = await removeCheckin(props.slug, props.meetingId, props.checkinId);
            setError(res?.error ?? null);
          });
        }}
        className="rounded-md px-2 py-1 text-sm text-ink-3 transition-[background-color,color,opacity,transform] duration-150 select-none hover:bg-stop-soft hover:text-stop-ink active:scale-[0.95] disabled:opacity-50 sm:opacity-60 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      >
        {pending ? 'Removing…' : 'Remove'}
      </button>
    </>
  );
}

// Members who aren't on the list yet. Type to narrow it, click to add ('manual').
export function AddStudent({ slug, meetingId, candidates }: { slug: string; meetingId: string; candidates: Candidate[] }) {
  const [query, setQuery] = useState('');
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, showToast] = useToast();
  const q = normalizeName(query);
  const matches = q ? candidates.filter((c) => normalizeName(`${c.first_name} ${c.last_name}`).includes(q)) : candidates;
  const shown = matches.slice(0, SHOW);

  return (
    <section aria-labelledby="absent-title" className={`${panel} p-5`}>
      {toast}
      <h2 id="absent-title" className="font-semibold">
        Not checked in
        <span className="ml-2 text-sm font-normal text-ink-3 tabular-nums">{candidates.length}</span>
      </h2>
      {candidates.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Every member is on the list. Full house.</p>
      ) : (
        <>
          <label htmlFor="add-student" className="mt-1 block text-sm text-ink-2">
            Add someone who was there
          </label>
          <input
            id="add-student"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search members"
            autoComplete="off"
            className={`${field} mt-3`}
          />
          {q && matches.length === 0 && <p className="mt-3 text-sm text-ink-3">No members match &ldquo;{query.trim()}&rdquo;.</p>}
          <ul className="mt-2 -mx-2">
            {shown.map((c) => {
              const name = `${c.first_name} ${c.last_name}`;
              return (
                <li key={c.id} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-sunken">
                  <Avatar name={name} className="size-6 text-[10px]" />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {name}
                    <span className="ml-2 text-ink-3">{c.grade ? `Gr ${c.grade}` : 'Guest'}</span>
                  </span>
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={`Add ${name}`}
                    onClick={() => {
                      setAdding(c.id);
                      start(async () => {
                        const res = await addManual(slug, meetingId, c.id);
                        setError(res?.error ?? null);
                        if (!res?.error) {
                          setQuery('');
                          showToast(`Added ${name}`);
                        }
                        setAdding(null);
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium text-accent-ink transition-[background-color,color,transform] duration-150 select-none hover:bg-accent hover:text-surface active:scale-[0.94] disabled:opacity-50"
                  >
                    {adding === c.id ? (
                      <>
                        <Spinner className="size-3.5" /> Adding
                      </>
                    ) : (
                      <>
                        <span aria-hidden>+</span> Add
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {matches.length > SHOW && (
            <p className="mt-2 text-xs text-ink-3">
              {matches.length - SHOW} more. Search to find someone.
            </p>
          )}
          <p className="mt-3 border-t border-line pt-3 text-xs text-ink-3">
            Added people show as &ldquo;manual&rdquo; in the list and the CSV.
          </p>
        </>
      )}
      {error && <p className="mt-2 text-sm text-stop-ink">{error}</p>}
    </section>
  );
}
