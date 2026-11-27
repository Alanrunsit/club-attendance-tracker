// Shared building blocks. Plain class strings so server and client components
// can both use them without an extra wrapper.

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50';

export const btn = {
  primary: `${btnBase} bg-accent px-4 py-2 text-surface hover:bg-accent-hover`,
  dark: `${btnBase} bg-ink px-4 py-2 text-surface hover:bg-ink-2`,
  secondary: `${btnBase} border border-line-strong bg-surface px-4 py-2 text-ink hover:border-ink-3 hover:bg-sunken`,
  ghost: `${btnBase} px-3 py-2 text-ink-2 hover:bg-sunken hover:text-ink`,
  danger: `${btnBase} px-2 py-1 text-sm text-ink-3 hover:bg-stop-soft hover:text-stop-ink`,
  lg: 'px-5 py-2.5 text-base',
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
