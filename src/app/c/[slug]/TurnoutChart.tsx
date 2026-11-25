import { SCHOOL_TIME_ZONE } from '@/lib/csv';

type Point = { meetingId: string; title: string; kind: 'meeting' | 'event'; date: string; count: number };

const label = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, month: 'numeric', day: 'numeric' });

// Plain SVG bars, one per closed meeting (last 12). Events are lighter.
export function TurnoutChart({ points }: { points: Point[] }) {
  const shown = points.slice(-12);
  if (shown.length === 0) return null;

  const W = 640;
  const H = 200;
  const top = 20;
  const bottom = 24;
  const max = Math.max(1, ...shown.map((p) => p.count));
  const slot = W / shown.length;
  const bar = Math.min(48, slot * 0.6);
  const y = (n: number) => top + (H - top - bottom) * (1 - n / max);

  return (
    <figure className="rounded-xl border border-zinc-200 bg-white p-5">
      <figcaption className="flex items-center justify-between text-sm">
        <span className="font-medium">Turnout per meeting</span>
        <span className="flex items-center gap-3 text-zinc-500">
          <span className="flex items-center gap-1">
            <span className="inline-block size-2.5 rounded-sm bg-zinc-800" /> Meeting
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block size-2.5 rounded-sm bg-violet-300" /> Event
          </span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Turnout per meeting: ${shown.map((p) => `${p.title} ${p.count}`).join(', ')}`}
        className="mt-3 h-auto w-full"
      >
        <line x1={0} x2={W} y1={H - bottom} y2={H - bottom} className="stroke-zinc-200" />
        {shown.map((p, i) => {
          const x = i * slot + (slot - bar) / 2;
          const yTop = y(p.count);
          return (
            <g key={p.meetingId}>
              <title>{`${p.title}: ${p.count}`}</title>
              <rect
                x={x}
                y={yTop}
                width={bar}
                height={H - bottom - yTop}
                rx={3}
                className={p.kind === 'event' ? 'fill-violet-300' : 'fill-zinc-800'}
              />
              <text x={x + bar / 2} y={yTop - 5} textAnchor="middle" className="fill-zinc-700 text-[12px] tabular-nums">
                {p.count}
              </text>
              <text x={x + bar / 2} y={H - 6} textAnchor="middle" className="fill-zinc-500 text-[11px]">
                {label.format(new Date(p.date))}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
