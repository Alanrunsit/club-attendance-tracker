// Shared building blocks. Plain class strings so server and client components
// can both use them without an extra wrapper.

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium select-none transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50';
// Filled buttons lift a little on hover, like something you can press.
const lift = 'shadow-[0_1px_0_oklch(1_0_0/0.15)_inset,0_1px_2px_oklch(0.3_0.02_70/0.12)] hover:-translate-y-px hover:shadow-raised active:translate-y-0';

export const btn = {
  primary: `${btnBase} ${lift} bg-accent px-4 py-2 text-surface hover:bg-accent-hover`,
  go: `${btnBase} ${lift} bg-go px-4 py-2 text-surface hover:bg-go-ink`,
  dark: `${btnBase} ${lift} bg-ink px-4 py-2 text-surface hover:bg-ink-2`,
  secondary: `${btnBase} border border-line-strong bg-surface px-4 py-2 text-ink hover:border-ink-3 hover:bg-sunken`,
  ghost: `${btnBase} px-3 py-2 text-ink-2 hover:bg-sunken hover:text-ink`,
  danger: `${btnBase} px-2 py-1 text-sm text-ink-3 hover:bg-stop-soft hover:text-stop-ink`,
  lg: 'px-5 py-2.5 text-base',
  xl: 'px-6 py-3.5 text-lg rounded-xl',
};

export const field =
  'w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-ink placeholder:text-ink-3 transition-colors hover:border-ink-3 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15';

export const label = 'block text-sm font-medium text-ink';
export const hint = 'text-sm text-ink-2';
export const panel = 'rounded-xl border border-line bg-surface';
export const eyebrow = 'text-xs font-semibold uppercase tracking-[0.08em] text-ink-3';

type Tone = 'neutral' | 'accent' | 'go' | 'wait' | 'stop' | 'event';
const PILL: Record<Tone, string> = {
  neutral: 'bg-sunken text-ink-2',
  accent: 'bg-accent-soft text-accent-ink',
  go: 'bg-go-soft text-go-ink',
  wait: 'bg-wait-soft text-wait-ink',
  stop: 'bg-stop-soft text-stop-ink',
  event: 'bg-event-soft text-event-ink',
};

export function Pill({ tone = 'neutral', children, className = '' }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${PILL[tone]} ${className}`}>
      {children}
    </span>
  );
}

// The app mark: a rounded tile with a check, drawn so it reads at 20px.
export function Logo({ className = 'size-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="9" className="fill-accent" />
      <path d="M9.5 16.5l4.5 4.5 8.5-9.5" fill="none" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="stroke-surface" />
    </svg>
  );
}

// Initials avatar. Hue comes from the name so a person keeps one color.
export function Avatar({ name, className = 'size-7 text-xs' }: { name: string; className?: string }) {
  const parts = name.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}
      style={{ background: `oklch(0.93 0.045 ${h})`, color: `oklch(0.38 0.09 ${h})` }}
    >
      {initials}
    </span>
  );
}

// Small spinner for buttons that are waiting on the server.
export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={`spin ${className}`}>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// The kiosk's check, drawn in. Used for small "done" moments outside the kiosk.
export function DrawnCheck({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={`check-pop ${className}`}>
      <circle cx="10" cy="10" r="10" className="fill-go" />
      <path d="M5.8 10.4l2.7 2.7 5.7-6.2" pathLength={1} fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="draw-path stroke-surface" />
    </svg>
  );
}

// Overlapping faces for "who came". Shows up to `max`, then "+N".
export function AvatarStack({ names, total, max = 5, size = 'size-7 text-[10px]' }: { names: string[]; total: number; max?: number; size?: string }) {
  const shown = names.slice(0, max);
  const extra = total - shown.length;
  return (
    <span className="flex items-center" aria-hidden>
      {shown.map((n, i) => (
        <Avatar key={`${n}-${i}`} name={n} className={`${size} -ml-2 ring-2 ring-surface first:ml-0`} />
      ))}
      {extra > 0 && (
        <span className={`${size} -ml-2 inline-flex items-center justify-center rounded-full bg-sunken font-semibold text-ink-2 ring-2 ring-surface`}>
          +{extra}
        </span>
      )}
    </span>
  );
}
