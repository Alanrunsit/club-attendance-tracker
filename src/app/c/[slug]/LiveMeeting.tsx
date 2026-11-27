'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase/client';
import { Avatar } from '@/components/ui';

export type LiveArrival = { id: string; first: string; last: string };
type RecentJoin = { students: { id: string; first_name: string; last_name: string } | null };

const POLL_MS = 4000;

// Watches an open meeting from another device: the count ticks up and new
// arrivals slide in, the same way they do on the kiosk.
export function LiveMeeting({
  slug,
  meeting,
  sinceLabel,
  initialCount,
  initialRecent,
  members,
  resume,
}: {
  slug: string;
  meeting: { id: string; title: string };
  sinceLabel: string;
  initialCount: number;
  initialRecent: LiveArrival[];
  members: number;
  resume: () => Promise<void>;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createBrowserClient());
  const [count, setCount] = useState(initialCount);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  const [recent, setRecent] = useState<(LiveArrival & { fresh?: boolean })[]>(initialRecent);
  const countRef = useRef(initialCount);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (document.visibilityState === 'visible') {
        const [{ count: n }, { data: latest }, { data: m }] = await Promise.all([
          supabase.from('checkins').select('id', { count: 'exact', head: true }).eq('meeting_id', meeting.id),
          supabase
            .from('checkins')
            .select('students(id, first_name, last_name)')
            .eq('meeting_id', meeting.id)
            .order('checked_in_at', { ascending: false })
            .limit(6)
            .returns<RecentJoin[]>(),
          supabase.from('meetings').select('closed_at').eq('id', meeting.id).maybeSingle(),
        ]);
        if (stopped) return;
        if (m?.closed_at) {
          router.refresh(); // it ended: the page swaps back to "Start meeting"
          return;
        }
        if (typeof n === 'number' && n !== countRef.current) {
          if (n > countRef.current) setDelta((d) => ({ n: n - countRef.current, key: (d?.key ?? 0) + 1 }));
          countRef.current = n;
          setCount(n);
        }
        if (latest) {
          setRecent((old) => {
            const seen = new Set(old.map((a) => a.id));
            const next = latest
              .map((c) => c.students)
              .filter((s): s is NonNullable<RecentJoin['students']> => Boolean(s))
              .map((s) => ({ id: s.id, first: s.first_name, last: s.last_name, fresh: !seen.has(s.id) }));
            const same = next.length === old.length && next.every((a, i) => a.id === old[i].id);
            return same ? old : next;
          });
        }
      }
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [supabase, meeting.id, router]);

  const share = members > 0 ? Math.min(100, Math.round((100 * count) / members)) : null;

  return (
    <section
      aria-labelledby="live-title"
      className="relative overflow-hidden rounded-2xl bg-go text-surface shadow-[0_20px_50px_-24px_oklch(0.4_0.11_152/0.7)]"
    >
      <Glow />
      <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <p className="flex items-center gap-2.5 text-sm font-semibold tracking-[0.08em] uppercase">
            <span className="relative flex size-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-surface/70 motion-reduce:hidden" />
              <span className="relative size-2.5 rounded-full bg-surface" />
            </span>
            Live now
            <span className="font-normal tracking-normal text-surface/75 normal-case">· since {sinceLabel}</span>
          </p>
          <h2 id="live-title" className="display mt-3 truncate text-3xl font-semibold sm:text-4xl">
            {meeting.title}
          </h2>

          <div className="mt-6 flex items-end gap-4">
            <div className="relative">
              <span className="block overflow-hidden text-[clamp(4.5rem,12vw,7.5rem)] leading-[0.9] font-semibold tracking-tight tabular-nums">
                <span key={count} data-testid="live-count" className={`inline-block ${delta ? 'tick-in' : ''}`}>
                  {count}
                </span>
              </span>
              {delta && (
                <span key={delta.key} aria-hidden className="plus-one absolute -top-4 -right-8 text-2xl font-semibold">
                  +{delta.n}
                </span>
              )}
            </div>
            <div className="pb-2 text-lg leading-snug text-surface/85">
              checked in
              {share !== null && (
                <span className="block text-sm text-surface/70">
                  {share}% of {members} members
                </span>
              )}
            </div>
          </div>
          {share !== null && (
            <div className="mt-4 h-2 max-w-md overflow-hidden rounded-full bg-surface/20" aria-hidden>
              <div className="h-full rounded-full bg-surface transition-[width] duration-700 ease-out" style={{ width: `${share}%` }} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
          <form action={resume} className="contents">
            <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-surface px-5 font-semibold text-go-ink shadow-[0_8px_20px_-8px_oklch(0.3_0.1_152/0.6)] transition-[transform,box-shadow] duration-150 select-none hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]">
              <svg viewBox="0 0 20 20" aria-hidden className="size-5">
                <rect x="3" y="4" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M7 17h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              Open kiosk on this device
            </button>
          </form>
          <Link
            href={`/c/${slug}/meetings/${meeting.id}`}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 font-medium ring-1 ring-surface/40 transition-[background-color,transform] duration-150 select-none ring-inset hover:bg-surface/12 active:scale-[0.97]"
          >
            See the list
            <span aria-hidden>→</span>
          </Link>
        </div>
      </div>

      <ArrivalStrip recent={recent} />
    </section>
  );
}

function ArrivalStrip({ recent }: { recent: (LiveArrival & { fresh?: boolean })[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  const prev = useRef(new Map<string, number>());

  // Same FLIP glide as the kiosk strip: chips already there slide over.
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

  return (
    <div className="relative flex items-center gap-4 overflow-hidden border-t border-surface/20 bg-go-ink/25 px-6 py-3 sm:px-8">
      <span className="shrink-0 text-xs font-semibold tracking-[0.08em] text-surface/75 uppercase">Just in</span>
      {recent.length === 0 ? (
        <span className="text-sm text-surface/75">Waiting for the first scan…</span>
      ) : (
        <ol ref={listRef} aria-label="Latest check-ins" className="flex min-w-0 gap-2">
          {recent.map((a) => (
            <li
              key={a.id}
              data-key={a.id}
              className={`flex shrink-0 items-center gap-2 rounded-full bg-surface/15 py-1 pr-3.5 pl-1 text-sm font-medium ring-1 ring-surface/25 ${
                a.fresh ? 'chip-in' : ''
              }`}
            >
              <Avatar name={`${a.first} ${a.last}`} className="size-6 text-[10px]" />
              {a.first} {a.last.slice(0, 1)}.
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// Soft light that drifts behind the panel, so it reads as "on".
function Glow() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="scan-beam absolute inset-y-0 left-0 w-full bg-linear-to-r from-transparent via-surface/10 to-transparent" />
      <span className="absolute -top-24 -right-16 size-72 rounded-full bg-surface/10 blur-3xl" />
    </span>
  );
}
