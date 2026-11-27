'use client';

import { useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CheckInResult } from '@/lib/types';

export type NameMatch = {
  student_id: string;
  first_name: string;
  last_name: string;
  grade: number | null;
  has_id: boolean;
  is_member: boolean;
};

type Done = (result: CheckInResult, isNew: boolean) => void;

const FORM_TIMEOUT_MS = 60_000;
const input =
  'mt-1.5 w-full rounded-xl border-2 border-line-strong bg-surface px-4 py-3.5 text-2xl text-ink transition-colors focus:border-accent focus:ring-4 focus:ring-accent/15 focus:outline-none focus-visible:outline-none';
const press = 'transition-[background-color,border-color,box-shadow,transform] duration-150 select-none active:scale-[0.97] disabled:opacity-50';
const primary = `rounded-xl bg-accent px-7 py-3.5 text-xl font-medium text-surface shadow-raised hover:-translate-y-px hover:bg-accent-hover active:translate-y-0 ${press}`;
const secondary = `rounded-xl border border-line-strong bg-surface px-6 py-3.5 text-xl text-ink-2 hover:bg-sunken hover:text-ink ${press}`;
const sheet = 'animate-fade-up w-full max-w-2xl rounded-3xl border border-line bg-surface p-6 shadow-float sm:p-10';
const heading = 'display text-4xl font-semibold sm:text-5xl';
const fieldLabel = 'block text-xl font-medium text-ink-2';

// Forms close themselves after a minute with no typing, so a half-filled form
// never blocks the next student.
function useIdleCancel(onCancel: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelRef = useRef(onCancel);
  useEffect(() => {
    cancelRef.current = onCancel;
  });
  const touch = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => cancelRef.current(), FORM_TIMEOUT_MS);
  };
  useEffect(() => {
    touch();
    return () => clearTimeout(timer.current);
  }, []);
  return touch;
}

function rpcError(message: string | undefined): string {
  if (message === 'meeting_closed') return 'This meeting has ended.';
  if (message === 'not_officer') return "This laptop's officer isn't on this club's list.";
  return 'Not saved. Check the wifi and try again.';
}

function MatchList({ matches, onPick }: { matches: NameMatch[]; onPick: (m: NameMatch) => void }) {
  return (
    <ul className="space-y-3">
      {matches.map((m) => (
        <li key={m.student_id}>
          <button
            type="button"
            onClick={() => onPick(m)}
            className={`flex w-full items-center justify-between rounded-2xl border-2 border-line bg-surface px-6 py-5 text-left text-2xl font-medium hover:border-accent hover:bg-accent-soft ${press}`}
          >
            <span>
              {m.first_name} {m.last_name}
            </span>
            <span className="text-lg font-normal text-ink-3">{m.grade ? `Grade ${m.grade}` : 'Guest'}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// First-time check-in. With a scanned code, it first looks for a name-only
// record with the same name ("Is this you?") so the ID gets linked to it
// instead of making a duplicate student.
export function RegisterForm(props: {
  supabase: SupabaseClient;
  meetingId: string;
  code: string | null;
  heading: string;
  initialFirst?: string;
  initialLast?: string;
  onDone: Done;
  onCancel: () => void;
}) {
  const { supabase, meetingId, code, onDone, onCancel } = props;
  const [first, setFirst] = useState(props.initialFirst ?? '');
  const [last, setLast] = useState(props.initialLast ?? '');
  const [grade, setGrade] = useState('');
  const [matches, setMatches] = useState<NameMatch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const touch = useIdleCancel(onCancel);

  async function register(linkId: string | null) {
    setPending(true);
    setError(null);
    const { data, error } = await supabase.rpc('register_student', {
      p_meeting_id: meetingId,
      p_code: code,
      p_first: first.trim(),
      p_last: last.trim(),
      p_grade: grade === 'guest' || grade === '' ? null : Number(grade),
      p_link_student_id: linkId,
    });
    setPending(false);
    if (error) return setError(rpcError(error.message));
    onDone(data as CheckInResult, linkId === null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code) return register(null);
    setPending(true);
    setError(null);
    const { data, error } = await supabase.rpc('find_name_matches', {
      p_meeting_id: meetingId,
      p_first: first,
      p_last: last,
    });
    setPending(false);
    if (error) return setError(rpcError(error.message));
    const linkable = ((data ?? []) as NameMatch[]).filter((m) => !m.has_id);
    if (linkable.length > 0) setMatches(linkable);
    else await register(null);
  }

  if (matches) {
    return (
      <div className={`${sheet} space-y-6`}>
        <h2 className={heading}>Is this you?</h2>
        <p className="text-xl text-ink-2">Tap your name.</p>
        <MatchList matches={matches} onPick={(m) => register(m.student_id)} />
        <div className="flex gap-3 pt-2">
          <button type="button" disabled={pending} onClick={() => register(null)} className={secondary}>
            No, I&apos;m new
          </button>
          <button type="button" onClick={onCancel} className={secondary}>
            Cancel
          </button>
        </div>
        {error && <p className="text-xl font-medium text-stop-ink">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} onChange={touch} className={`${sheet} space-y-6`}>
      <h2 className={heading}>{props.heading}</h2>
      <div className="grid grid-cols-2 gap-4">
        <label className={fieldLabel}>
          First name
          <input autoFocus required value={first} onChange={(e) => setFirst(e.target.value)} className={input} />
        </label>
        <label className={fieldLabel}>
          Last name
          <input required value={last} onChange={(e) => setLast(e.target.value)} className={input} />
        </label>
      </div>
      <label className={fieldLabel}>
        Grade
        <select required value={grade} onChange={(e) => setGrade(e.target.value)} className={input}>
          <option value="" disabled>
            Pick one
          </option>
          {[9, 10, 11, 12].map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          <option value="guest">Guest</option>
        </select>
      </label>
      {error && <p className="text-xl font-medium text-stop-ink">{error}</p>}
      <div className="flex gap-3 pt-2">
        <button disabled={pending} className={primary}>
          Check in
        </button>
        <button type="button" onClick={onCancel} className={secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// "No ID? Type your name." Matches this club's members (and name-only
// records); none found → hand off to RegisterForm without a code.
export function NameEntry(props: {
  supabase: SupabaseClient;
  meetingId: string;
  onDone: Done;
  onNotFound: (first: string, last: string) => void;
  onCancel: () => void;
}) {
  const { supabase, meetingId, onDone, onNotFound, onCancel } = props;
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [matches, setMatches] = useState<NameMatch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const touch = useIdleCancel(onCancel);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { data, error } = await supabase.rpc('find_name_matches', {
      p_meeting_id: meetingId,
      p_first: first,
      p_last: last,
    });
    setPending(false);
    if (error) return setError(rpcError(error.message));
    const found = (data ?? []) as NameMatch[];
    if (found.length === 0) onNotFound(first.trim(), last.trim());
    else setMatches(found);
  }

  async function pick(m: NameMatch) {
    setPending(true);
    setError(null);
    const { data, error } = await supabase.rpc('check_in_student', {
      p_meeting_id: meetingId,
      p_student_id: m.student_id,
      p_method: 'name',
    });
    setPending(false);
    if (error) return setError(rpcError(error.message));
    onDone(data as CheckInResult, false);
  }

  if (matches) {
    return (
      <div className={`${sheet} space-y-6`}>
        <h2 className={heading}>Is this you?</h2>
        <p className="text-xl text-ink-2">Tap your name.</p>
        <MatchList matches={matches} onPick={pick} />
        <div className="flex gap-3 pt-2">
          <button type="button" disabled={pending} onClick={() => onNotFound(first.trim(), last.trim())} className={secondary}>
            None of these
          </button>
          <button type="button" onClick={onCancel} className={secondary}>
            Cancel
          </button>
        </div>
        {error && <p className="text-xl font-medium text-stop-ink">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={find} onChange={touch} className={`${sheet} space-y-6`}>
      <div>
        <h2 className={heading}>Type your name</h2>
        <p className="mt-2 text-xl text-ink-2">We&apos;ll find you on the club list.</p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <label className={fieldLabel}>
          First name
          <input autoFocus required value={first} onChange={(e) => setFirst(e.target.value)} className={input} />
        </label>
        <label className={fieldLabel}>
          Last name
          <input required value={last} onChange={(e) => setLast(e.target.value)} className={input} />
        </label>
      </div>
      {error && <p className="text-xl font-medium text-stop-ink">{error}</p>}
      <div className="flex gap-3 pt-2">
        <button disabled={pending} className={primary}>
          Find me
        </button>
        <button type="button" onClick={onCancel} className={secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}
