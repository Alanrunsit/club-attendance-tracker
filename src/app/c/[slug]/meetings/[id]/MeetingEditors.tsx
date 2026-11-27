'use client';

import { useState, useTransition } from 'react';
import { normalizeName } from '@/lib/normalize';
import { Avatar, btn, field, panel } from '@/components/ui';
import { addManual, removeCheckin } from './actions';

type Candidate = { id: string; first_name: string; last_name: string; grade: number | null };

const SHOW = 10;

export function RemoveButton(props: { slug: string; meetingId: string; checkinId: string; name: string }) {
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
        className={`${btn.danger} opacity-60 group-hover:opacity-100 focus-visible:opacity-100`}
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
  const q = normalizeName(query);
  const matches = q ? candidates.filter((c) => normalizeName(`${c.first_name} ${c.last_name}`).includes(q)) : candidates;
  const shown = matches.slice(0, SHOW);

  return (
    <section aria-labelledby="absent-title" className={`${panel} p-5`}>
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
                <li key={c.id} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-sunken">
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
                        if (!res?.error) setQuery('');
                        setAdding(null);
                      });
                    }}
                    className="rounded-md px-2 py-1 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-soft disabled:opacity-50"
                  >
                    {adding === c.id ? 'Adding…' : 'Add'}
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
