'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createBrowserClient } from '@/lib/supabase/client';
import { createScanQueue, type ScanQueue } from '@/lib/kiosk/queue';
import { cardFor, errorCard, RETRY_CARD, type Card } from '@/lib/kiosk/messages';
import { normalizeScan } from '@/lib/normalize';
import type { CheckInResult } from '@/lib/types';
import { KioskControls } from './KioskControls';
import { NameEntry, RegisterForm } from './forms';

type Mode =
  | { kind: 'scan' }
  | { kind: 'register'; code: string | null; first?: string; last?: string }
  | { kind: 'name' };

const CARD_MS = 2000;

const TONES: Record<Card['tone'], string> = {
  green: 'bg-green-600 text-white',
  yellow: 'bg-amber-300 text-amber-950',
  blue: 'bg-sky-600 text-white',
  red: 'bg-red-600 text-white',
};

export function Kiosk(props: { meetingId: string; clubName: string; title: string; initialCount: number }) {
  const { meetingId } = props;
  const [supabase] = useState(() => createBrowserClient());
  const [count, setCount] = useState(props.initialCount);
  const [card, setCard] = useState<Card | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [mode, setMode] = useState<Mode>({ kind: 'scan' });
  const [dialogOpen, setDialogOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<ScanQueue | null>(null);
  const cardTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const scanning = mode.kind === 'scan' && !dialogOpen;
  const focusInput = useCallback(() => inputRef.current?.focus(), []);

  const showCard = useCallback(
    (c: Card) => {
      clearTimeout(cardTimer.current);
      setCard(c);
      cardTimer.current = setTimeout(() => {
        setCard(null);
        focusInput();
      }, CARD_MS);
    },
    [focusInput],
  );

  const handleResult = useCallback(
    (r: CheckInResult, isNew = false) => {
      if (r.status === 'checked_in') setCount((n) => n + 1);
      if (r.status === 'unknown_code') return; // caller opens the register form
      showCard(cardFor(r, { isNew }));
    },
    [showCard],
  );

  // One queue per kiosk page. It survives reloads through localStorage.
  useEffect(() => {
    const queue = createScanQueue({
      storage: window.localStorage,
      send: async (s) => {
        const { data, error } = await supabase.rpc('check_in_by_code', { p_meeting_id: s.meetingId, p_code: s.code });
        if (error) throw new Error(error.message);
        return data as CheckInResult;
      },
      onResult: (s, r) => {
        if (queue.pending().length === 0) setRetrying(false);
        if (s.meetingId !== meetingId) return; // left over from an earlier meeting
        if (r.status === 'unknown_code') setMode({ kind: 'register', code: s.code });
        handleResult(r);
      },
      onError: (s, e) => {
        if (queue.pending().length === 0) setRetrying(false);
        if (s.meetingId === meetingId) showCard(errorCard(e));
      },
      onRetry: () => setRetrying(true),
    });
    queueRef.current = queue;
    return () => {
      queue.stop();
      queueRef.current = null;
    };
  }, [supabase, meetingId, handleResult, showCard]);

  // Trap the browser Back button. Next keeps the previous page mounted (hidden),
  // so Back would show the club page without asking for the PIN.
  useEffect(() => {
    const trap = () => window.history.pushState(null, '', window.location.href);
    trap();
    window.addEventListener('popstate', trap);
    return () => window.removeEventListener('popstate', trap);
  }, []);

  // Keep the scan box focused whenever nothing else needs the keyboard.
  useEffect(() => {
    if (scanning) focusInput();
  }, [scanning, focusInput]);

  function onScan(e: React.FormEvent) {
    e.preventDefault();
    const code = normalizeScan(inputRef.current?.value ?? '');
    if (inputRef.current) inputRef.current.value = '';
    if (code) queueRef.current?.add(code, meetingId);
  }

  const backToScan = () => setMode({ kind: 'scan' });
  const finished = (r: CheckInResult, isNew: boolean) => {
    backToScan();
    handleResult(r, isNew);
  };

  const shown = retrying ? RETRY_CARD : card;

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-white">
      <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4">
        <div>
          <h1 className="text-2xl font-semibold">{props.clubName}</h1>
          <p className="text-lg text-zinc-500">{props.title}</p>
        </div>
        <p className="text-right">
          <span data-testid="checkin-count" className="block text-5xl font-semibold tabular-nums">
            {count}
          </span>
          <span className="text-zinc-500">checked in</span>
        </p>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-8 p-8">
        {mode.kind === 'register' && (
          <RegisterForm
            supabase={supabase}
            meetingId={meetingId}
            code={mode.code}
            heading={mode.code ? 'New here? Enter your name.' : "We couldn't find you. Enter your details."}
            initialFirst={mode.first}
            initialLast={mode.last}
            onDone={finished}
            onCancel={backToScan}
          />
        )}
        {mode.kind === 'name' && (
          <NameEntry
            supabase={supabase}
            meetingId={meetingId}
            onDone={finished}
            onNotFound={(first, last) => setMode({ kind: 'register', code: null, first, last })}
            onCancel={backToScan}
          />
        )}

        <form onSubmit={onScan} className={mode.kind === 'scan' ? 'w-full max-w-xl' : 'sr-only'}>
          <label htmlFor="scan" className="block text-center text-2xl text-zinc-600">
            Scan your ID
          </label>
          <input
            id="scan"
            ref={inputRef}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            onBlur={() => {
              if (scanning) setTimeout(focusInput, 0);
            }}
            className="mt-3 w-full rounded-2xl border-2 border-zinc-300 px-6 py-5 text-center font-mono text-3xl focus:border-zinc-900 focus:outline-none"
          />
        </form>

        {mode.kind === 'scan' && (
          <div className="flex h-36 w-full max-w-xl items-center justify-center">
            {shown ? (
              <div role="status" className={`w-full rounded-2xl px-8 py-8 text-center text-4xl font-semibold ${TONES[shown.tone]}`}>
                {shown.text}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setMode({ kind: 'name' })}
                className="rounded-xl border border-zinc-300 px-6 py-3 text-xl text-zinc-700 hover:bg-zinc-50"
              >
                No ID? Type your name.
              </button>
            )}
          </div>
        )}
      </main>

      <footer className="px-8 py-4">
        <KioskControls meetingId={meetingId} onDialogChange={setDialogOpen} />
      </footer>
    </div>
  );
}
