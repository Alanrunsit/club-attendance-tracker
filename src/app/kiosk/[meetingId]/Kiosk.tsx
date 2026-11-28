'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createBrowserClient } from '@/lib/supabase/client';
import { createScanQueue, type ScanQueue } from '@/lib/kiosk/queue';
import { cardFor, cardText, errorCard, RETRY_CARD, type Card } from '@/lib/kiosk/messages';
import { chime } from '@/lib/kiosk/sound';
import { normalizeScan } from '@/lib/normalize';
import type { CheckInResult } from '@/lib/types';
import { Avatar, Logo } from '@/components/ui';
import { KioskControls } from './KioskControls';
import { NameEntry, RegisterForm } from './forms';

type Mode =
  | { kind: 'scan' }
  | { kind: 'register'; code: string | null; first?: string; last?: string }
  | { kind: 'name' };

export type Arrival = { id: string; first: string; last: string };

// How long a result stays up. The next scan replaces it at once; nothing here
// ever waits for an animation before accepting input.
const CARD_MS = 2000;
const LEAVE_MS = 280;
const RECENT_MAX = 6;

const FLOOD: Record<Card['tone'], string> = {
  green: 'bg-go text-surface',
  yellow: 'bg-wait text-ink',
  blue: 'bg-accent text-surface',
  red: 'bg-stop text-surface',
};

type Flash = { card: Card; id: number; leaving: boolean; x: string; y: string };

// Sound on/off, remembered on this laptop.
const SOUND_KEY = 'kiosk-sound';
const soundListeners = new Set<() => void>();
const soundStore = {
  subscribe(fn: () => void) {
    soundListeners.add(fn);
    return () => soundListeners.delete(fn);
  },
  get: () => window.localStorage.getItem(SOUND_KEY) !== 'off',
  set(on: boolean) {
    window.localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    soundListeners.forEach((fn) => fn());
  },
};

export function Kiosk(props: {
  meetingId: string;
  clubName: string;
  title: string;
  initialCount: number;
  initialRecent: Arrival[];
}) {
  const { meetingId } = props;
  const [supabase] = useState(() => createBrowserClient());
  const [count, setCount] = useState(props.initialCount);
  const [bumps, setBumps] = useState(0);
  const [recent, setRecent] = useState<(Arrival & { fresh?: boolean })[]>(props.initialRecent);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [mode, setMode] = useState<Mode>({ kind: 'scan' });
  const [dialogOpen, setDialogOpen] = useState(false);
  const sound = useSyncExternalStore(soundStore.subscribe, soundStore.get, () => true);
  const soundRef = useRef(sound);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const queueRef = useRef<ScanQueue | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const seq = useRef(0);

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  const scanning = mode.kind === 'scan' && !dialogOpen;
  const scanningRef = useRef(scanning);
  useEffect(() => {
    scanningRef.current = scanning;
  }, [scanning]);
  const focusInput = useCallback(() => inputRef.current?.focus(), []);
  // The one place that decides whether the scan box takes focus back. It runs
  // from timers, so it reads the live ref and the live activeElement, never
  // values captured when the timer was queued. Body or a button gets refocused
  // (a scanner's Enter on a button would press it); another text field doesn't.
  const refocusIfIdle = useCallback(() => {
    if (!scanningRef.current) return;
    const el = document.activeElement;
    if (
      el instanceof HTMLElement &&
      el !== inputRef.current &&
      (el.matches('input, textarea, select') || el.isContentEditable)
    ) {
      return;
    }
    focusInput();
  }, [focusInput]);

  const showCard = useCallback(
    (card: Card) => {
      timers.current.forEach(clearTimeout);
      // The flood grows out of the scan box, or the middle of the screen.
      const r = boxRef.current?.getBoundingClientRect();
      const ok = r && r.width > 40;
      const x = ok ? `${r.left + r.width / 2}px` : '50%';
      const y = ok ? `${r.top + r.height / 2}px` : '50%';
      const id = ++seq.current;
      setFlash({ card, id, leaving: false, x, y });
      if (soundRef.current) chime(card.tone);
      timers.current = [
        setTimeout(() => setFlash((f) => (f && f.id === id ? { ...f, leaving: true } : f)), CARD_MS - LEAVE_MS),
        setTimeout(() => {
          setFlash((f) => (f && f.id === id ? null : f));
          refocusIfIdle();
        }, CARD_MS),
      ];
    },
    [refocusIfIdle],
  );

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const handleResult = useCallback(
    (r: CheckInResult, isNew = false) => {
      if (r.status === 'unknown_code') return; // caller opens the register form
      if (r.status === 'checked_in') {
        setCount((n) => n + 1);
        setBumps((n) => n + 1);
        const s = r.student;
        if (s) {
          setRecent((list) =>
            [{ id: s.id, first: s.first_name, last: s.last_name, fresh: true }, ...list.filter((a) => a.id !== s.id)].slice(
              0,
              RECENT_MAX,
            ),
          );
        }
      }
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

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-hidden bg-paper">
      {retrying && (
        <p role="alert" className="absolute inset-x-0 top-0 z-50 bg-stop py-3 text-center text-xl font-medium text-surface">
          {cardText(RETRY_CARD)}
        </p>
      )}

      <header className="flex items-start justify-between gap-8 px-6 pt-5 sm:px-10 sm:pt-[clamp(1.25rem,4vh,2rem)]">
        <div className="flex items-center gap-4">
          <Logo className="size-12" />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{props.clubName}</h1>
            <p className="mt-0.5 flex items-center gap-2 text-xl text-ink-2">
              <span className="live-dot inline-block size-2.5 rounded-full bg-go" aria-hidden />
              {props.title}
            </p>
          </div>
        </div>
        <Counter count={count} bumps={bumps} />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-[3vh] sm:px-10">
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

        <form onSubmit={onScan} className={mode.kind === 'scan' ? 'w-full max-w-2xl text-center' : 'sr-only'}>
          <label htmlFor="scan" className="display block text-[clamp(2.75rem,min(9vh,8vw),4.5rem)] font-semibold">
            Scan your ID
          </label>
          <div
            ref={boxRef}
            className="relative mx-auto mt-[clamp(1.25rem,4.5vh,2.5rem)] overflow-hidden rounded-2xl border-2 border-line-strong bg-surface shadow-raised transition-colors focus-within:border-accent"
          >
            <input
              id="scan"
              ref={inputRef}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              aria-describedby="scan-hint"
              onBlur={() => {
                setTimeout(refocusIfIdle, 0);
              }}
              className="relative z-10 w-full bg-transparent px-8 py-[clamp(1rem,3.5vh,1.75rem)] text-center font-mono text-3xl sm:text-4xl tracking-[0.2em] text-ink caret-accent outline-none"
            />
            <span
              aria-hidden
              className="scan-beam pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-linear-to-r from-transparent via-accent/10 to-transparent"
            />
          </div>
          <p id="scan-hint" className="mt-[clamp(0.75rem,2.5vh,1.25rem)] text-lg text-ink-3 sm:text-xl">
            Your name shows up here when you&apos;re in.
          </p>
        </form>

        {mode.kind === 'scan' && (
          <button
            type="button"
            onClick={() => setMode({ kind: 'name' })}
            className="mt-[clamp(1rem,4.5vh,2.5rem)] rounded-xl border border-line-strong bg-surface px-6 py-3 text-xl text-ink-2 shadow-raised transition-[background-color,color,transform,box-shadow] duration-150 select-none hover:-translate-y-px hover:bg-sunken hover:text-ink active:translate-y-0 active:scale-[0.97]"
          >
            No ID? Type your name.
          </button>
        )}
      </main>

      <RecentStrip recent={recent} />

      <footer className="px-6 pb-4 sm:px-10 sm:pb-5">
        <KioskControls
          meetingId={meetingId}
          onDialogChange={setDialogOpen}
          sound={sound}
          onSoundChange={soundStore.set}
        />
      </footer>

      {/* Results float over everything but never take clicks or focus. */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-0 z-40">
        {flash && <Flood key={flash.id} flash={flash} />}
      </div>
    </div>
  );
}

function Counter({ count, bumps }: { count: number; bumps: number }) {
  return (
    <div className="relative text-right">
      <span className="block overflow-hidden py-1 text-[clamp(4rem,13vh,6rem)] leading-none font-semibold tracking-tight tabular-nums">
        <span key={count} data-testid="checkin-count" className={`inline-block ${bumps ? 'tick-in' : ''}`}>
          {count}
        </span>
      </span>
      <span className="text-xl text-ink-2">checked in</span>
      {bumps > 0 && (
        <span key={bumps} aria-hidden className="plus-one absolute -top-3 -left-10 text-3xl font-semibold text-go">
          +1
        </span>
      )}
    </div>
  );
}

function Flood({ flash }: { flash: Flash }) {
  const { card } = flash;
  const isNew = card.tone === 'blue' && card.isName;
  return (
    <div
      data-leaving={flash.leaving || undefined}
      style={{ '--fx': flash.x, '--fy': flash.y } as React.CSSProperties}
      className={`flood absolute inset-0 flex flex-col items-center justify-center px-12 text-center ${FLOOD[card.tone]}`}
    >
      {isNew && (
        <>
          <span aria-hidden className="burst absolute top-1/2 left-1/2 size-[110vmax] rounded-full border-[3px] border-surface/40" />
          <span
            aria-hidden
            className="burst absolute top-1/2 left-1/2 size-[70vmax] rounded-full border-2 border-surface/30"
            style={{ animationDelay: '120ms' }}
          />
        </>
      )}
      <ResultIcon tone={card.tone} />
      <p className={`mt-8 w-full ${card.tone === 'yellow' ? 'flood-nudge' : ''}`}>
        <span className="flood-lead block text-4xl font-medium whitespace-nowrap opacity-85">{card.lead}</span>{' '}
        <span
          className={`flood-name display mx-auto mt-3 block max-w-[14ch] font-semibold text-balance ${
            card.isName ? 'text-[clamp(4.5rem,10vw,9.5rem)]' : 'text-6xl'
          }`}
        >
          {card.title}
        </span>
      </p>
      {card.tag && (
        <span className="flood-tag mt-10 rounded-full bg-surface/15 px-6 py-2 text-2xl font-medium ring-1 ring-surface/40">
          {card.tag}
        </span>
      )}
    </div>
  );
}

function ResultIcon({ tone }: { tone: Card['tone'] }) {
  const common = 'check-pop size-24';
  if (tone === 'green')
    return (
      <svg viewBox="0 0 48 48" aria-hidden className={common}>
        <circle cx="24" cy="24" r="22" className="fill-surface/20" />
        <path d="M14 25l7 7 14-15" pathLength={1} fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" className="draw-path stroke-current" />
      </svg>
    );
  if (tone === 'yellow')
    return (
      <svg viewBox="0 0 48 48" aria-hidden className={common}>
        <circle cx="24" cy="24" r="22" className="fill-ink/10" />
        <g transform="translate(7 8) scale(0.72)">
          <path d="M36 12 14 34l-10-10M44 20 29 35l-3-3" fill="none" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-current" />
        </g>
      </svg>
    );
  if (tone === 'blue')
    return (
      <svg viewBox="0 0 48 48" aria-hidden className={common}>
        <circle cx="24" cy="24" r="22" className="fill-surface/20" />
        <path d="M24 11l3.6 8.4 9.1.8-6.9 6 2.1 8.9L24 30.4l-7.9 4.7 2.1-8.9-6.9-6 9.1-.8z" className="fill-current" />
      </svg>
    );
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={common}>
      <circle cx="24" cy="24" r="22" className="fill-surface/20" />
      <path d="M24 13v14" fill="none" strokeWidth="4.5" strokeLinecap="round" className="stroke-current" />
      <circle cx="24" cy="34" r="2.8" className="fill-current" />
    </svg>
  );
}

// The last few arrivals. New ones slide in from the left; the rest glide over
// (FLIP: measure, then animate from the old spot with transforms only).
function RecentStrip({ recent }: { recent: (Arrival & { fresh?: boolean })[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  const prev = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = new Map<string, number>();
    for (const el of Array.from(list.children) as HTMLElement[]) {
      const key = el.dataset.key!;
      const left = el.getBoundingClientRect().left;
      next.set(key, left);
      const was = prev.current.get(key);
      if (!reduce && was !== undefined && was !== left) {
        el.animate([{ transform: `translateX(${was - left}px)` }, { transform: 'none' }], {
          duration: 420,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        });
      }
    }
    prev.current = next;
  }, [recent]);

  if (recent.length === 0) {
    return (
      <p className="px-6 pb-3 text-lg text-ink-3 sm:px-10" aria-hidden>
        Arrivals show up here.
      </p>
    );
  }

  return (
    <section aria-label="Just checked in" className="flex items-center gap-4 overflow-hidden px-6 pb-3 sm:px-10">
      <span className="shrink-0 text-sm font-semibold tracking-[0.08em] text-ink-3 uppercase">Just in</span>
      <ol ref={listRef} className="flex min-w-0 gap-2.5">
        {recent.map((a) => (
          <li
            key={a.id}
            data-key={a.id}
            className={`flex shrink-0 items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pr-4 pl-1.5 text-lg ${
              a.fresh ? 'chip-in' : ''
            }`}
          >
            <Avatar name={`${a.first} ${a.last}`} className="size-8 text-sm" />
            {a.first} {a.last.slice(0, 1)}.
          </li>
        ))}
      </ol>
    </section>
  );
}
