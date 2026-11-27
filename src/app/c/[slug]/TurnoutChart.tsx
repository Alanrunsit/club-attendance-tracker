'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SCHOOL_TIME_ZONE } from '@/lib/csv';

type Point = { meetingId: string; title: string; kind: 'meeting' | 'event'; date: string; count: number };

const short = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, month: 'short', day: 'numeric' });
const long = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric' });

const H = 220;
const PAD = { top: 16, right: 8, bottom: 28, left: 32 };
const BAR_MAX = 24;

// Clean whole-number y ticks: 0, a round step, up to just past the max.
// A club whose meetings all had 0 check-ins still gets a 0-1 axis.
function ticks(rawMax: number): number[] {
  const max = Math.max(1, rawMax);
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw);
  const out = [];
  for (let v = 0; v <= max + step * 0.25; v += step) out.push(v);
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
  return out;
}

// Columns per closed meeting (last 12). Meetings are accent, events magenta.
// Hover or focus a column for details; click it to open that meeting.
export function TurnoutChart({ points, slug, average }: { points: Point[]; slug: string; average: number | null }) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const shown = points.slice(-12);
  if (shown.length === 0) {
    return (
      <div className="flex h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-line-strong text-center">
        <p className="font-medium">Turnout shows up after your first meeting</p>
        <p className="mt-1 max-w-xs text-sm text-ink-2">Each finished meeting becomes a column here, so you can see if people keep coming back.</p>
      </div>
    );
  }

  const hasEvents = shown.some((p) => p.kind === 'event');
  const yTicks = ticks(Math.max(...shown.map((p) => p.count)));
  const yMax = yTicks[yTicks.length - 1];
  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / shown.length;
  const bar = Math.min(BAR_MAX, slot * 0.55);
  const y = (n: number) => PAD.top + innerH * (1 - n / yMax);
  const base = PAD.top + innerH;
  const labelEvery = slot < 44 ? 2 : 1;
  const last = shown.length - 1;
  const a = active === null ? null : shown[active];

  const open = (p: Point) => router.push(`/c/${slug}/meetings/${p.meetingId}`);

  return (
    <div>
      {hasEvents && (
        <div className="mb-2 flex justify-end gap-4 text-xs text-ink-2">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-accent" /> Meeting
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-event" /> Event
          </span>
        </div>
      )}
      <div ref={wrap} className="relative" onPointerLeave={() => setActive(null)}>
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={`Turnout per meeting: ${shown.map((p) => `${p.title} ${p.count}`).join(', ')}`}
          className="block max-w-full overflow-visible"
        >
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-line-strong' : 'stroke-line'} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tabular-nums">
                {t}
              </text>
            </g>
          ))}

          {shown.map((p, i) => {
            const cx = PAD.left + i * slot + slot / 2;
            const top = y(p.count);
            const h = Math.max(0, base - top);
            const r = Math.min(4, h);
            const dim = active !== null && active !== i;
            return (
              <g
                key={p.meetingId}
                role="link"
                tabIndex={0}
                aria-label={`${p.title}, ${long.format(new Date(p.date))}: ${p.count} checked in`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => open(p)}
                onKeyDown={(e) => e.key === 'Enter' && open(p)}
                className="cursor-pointer outline-none"
              >
                {/* Hit area: the whole slot, taller than the bar. */}
                <rect x={cx - slot / 2} y={PAD.top} width={slot} height={innerH} className="fill-transparent" />
                {active === i && (
                  <rect x={cx - slot / 2 + 2} y={PAD.top} width={slot - 4} height={innerH} rx={6} className="fill-sunken" />
                )}
                <path
                  d={`M${cx - bar / 2},${base} V${top + r} q0,${-r} ${r},${-r} H${cx + bar / 2 - r} q${r},0 ${r},${r} V${base} Z`}
                  style={{ '--i': i } as React.CSSProperties}
                  className={`bar-grow transition-opacity duration-150 ${p.kind === 'event' ? 'fill-event' : 'fill-accent'} ${dim ? 'opacity-40' : ''}`}
                />
                {i === last && active === null && (
                  <text x={cx} y={top - 6} textAnchor="middle" className="fill-ink text-[12px] font-semibold tabular-nums">
                    {p.count}
                  </text>
                )}
                {(i % labelEvery === (last % labelEvery) || i === active) && (
                  <text x={cx} y={H - 8} textAnchor="middle" className={`text-[11px] ${i === active ? 'fill-ink font-medium' : 'fill-ink-3'}`}>
                    {short.format(new Date(p.date))}
                  </text>
                )}
              </g>
            );
          })}
          {/* Average sits on top of the bars, labeled at the left so it never hits a bar label. */}
          {average !== null && average > 0 && (
            <g className="pointer-events-none">
              <line x1={PAD.left} x2={width - PAD.right} y1={y(average)} y2={y(average)} className="stroke-ink-2" strokeWidth={1} />
              <text
                x={PAD.left + 6}
                y={y(average) - 6}
                className="fill-ink-2 stroke-surface text-[11px] font-medium"
                strokeWidth={4}
                paintOrder="stroke"
                strokeLinejoin="round"
              >
                avg {average}
              </text>
            </g>
          )}
        </svg>

        {a && active !== null && (
          <div
            className="pointer-events-none absolute z-10 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-surface px-3 py-2 shadow-float"
            style={{
              left: Math.min(Math.max(PAD.left + active * slot + slot / 2, 90), width - 90),
              top: y(a.count) - 10,
            }}
          >
            <p className="text-lg leading-tight font-semibold tabular-nums">
              {a.count} <span className="text-sm font-normal text-ink-2">checked in</span>
            </p>
            <p className="mt-0.5 truncate text-sm text-ink">{a.title}</p>
            <p className="flex items-center gap-1.5 text-xs text-ink-3">
              <span className={`inline-block h-0.5 w-3 rounded-full ${a.kind === 'event' ? 'bg-event' : 'bg-accent'}`} />
              {a.kind === 'event' ? 'Event' : 'Meeting'} · {long.format(new Date(a.date))}
              {average !== null && a.kind === 'meeting' && (
                <span>
                  · {a.count >= average ? '+' : ''}
                  {Math.round((a.count - average) * 10) / 10} vs avg
                </span>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
