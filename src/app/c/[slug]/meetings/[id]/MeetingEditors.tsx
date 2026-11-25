'use client';

import { useState, useTransition } from 'react';
import { normalizeName } from '@/lib/normalize';
import { addManual, removeCheckin } from './actions';

type Candidate = { id: string; first_name: string; last_name: string; grade: number | null };

export function RemoveButton(props: { slug: string; meetingId: string; checkinId: string; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error && <span className="mr-2 text-sm text-red-700">{error}</span>}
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
        className="text-sm text-zinc-500 hover:text-red-700 disabled:opacity-50"
      >
        Remove
      </button>
    </>
  );
}

// Search the club's members who aren't on the list yet and add one ('manual').
export function AddStudent({ slug, meetingId, candidates }: { slug: string; meetingId: string; candidates: Candidate[] }) {
  const [query, setQuery] = useState('');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const q = normalizeName(query);
  const matches = q ? candidates.filter((c) => normalizeName(`${c.first_name} ${c.last_name}`).includes(q)).slice(0, 8) : [];

  return (
    <section className="max-w-md rounded-xl border border-zinc-200 bg-white p-5">
      <label htmlFor="add-student" className="block font-medium">
        Add someone who was there
      </label>
      <p className="text-sm text-zinc-500">Club members only. They&apos;ll show as &ldquo;manual&rdquo;.</p>
      <input
        id="add-student"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Start typing a name"
        autoComplete="off"
        className="mt-3 w-full rounded-lg border border-zinc-300 px-3 py-2"
      />
      {q && matches.length === 0 && <p className="mt-2 text-sm text-zinc-500">No members match.</p>}
      <ul className="mt-2 space-y-1">
        {matches.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              disabled={pending}
              aria-label={`Add ${c.first_name} ${c.last_name}`}
              onClick={() =>
                start(async () => {
                  const res = await addManual(slug, meetingId, c.id);
                  setError(res?.error ?? null);
                  if (!res?.error) setQuery('');
                })
              }
              className="flex w-full justify-between rounded-lg px-3 py-2 text-left hover:bg-zinc-100 disabled:opacity-50"
            >
              <span>
                {c.first_name} {c.last_name}
              </span>
              <span className="text-sm text-zinc-500">{c.grade ? `Grade ${c.grade}` : 'Guest'}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </section>
  );
}
