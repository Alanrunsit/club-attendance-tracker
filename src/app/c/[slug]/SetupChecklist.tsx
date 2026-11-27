import Link from 'next/link';
import { panel } from '@/components/ui';

export type SetupStep = {
  id: string;
  title: string;
  body: string;
  done: boolean;
  optional?: boolean;
  action?: { href: string; label: string };
};

// First-run guide on club home, kept to one slim row so hosting stays the
// main thing. Shows each step as a chip and only explains the next one. Goes
// away once the required steps are done.
export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  const R = 9;
  const C = 2 * Math.PI * R;
  return (
    <section aria-labelledby="setup-title" className={`${panel} flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:gap-6`}>
      <div className="flex shrink-0 items-center gap-3">
        <svg viewBox="0 0 24 24" className="size-9 -rotate-90" aria-hidden>
          <circle cx="12" cy="12" r={R} fill="none" strokeWidth="3" className="stroke-sunken" />
          <circle
            cx="12"
            cy="12"
            r={R}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - done / steps.length)}
            className="stroke-go transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div>
          <h2 id="setup-title" className="text-sm font-semibold">
            Finish setup
          </h2>
          <p className="text-xs text-ink-3 tabular-nums">
            {done} of {steps.length} done
          </p>
        </div>
      </div>

      <ol className="flex flex-wrap gap-1.5">
        {steps.map((s, i) => (
          <li
            key={s.id}
            data-testid={`setup-${s.id}`}
            data-done={s.done || undefined}
            className={`flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-sm ${
              s.done ? 'text-ink-3' : s === next ? 'bg-accent-soft font-medium text-accent-ink' : 'bg-sunken text-ink-2'
            }`}
          >
            {s.done ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-go-soft text-go-ink" aria-hidden>
                <svg viewBox="0 0 16 16" className="size-3">
                  <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            ) : (
              <span
                className={`flex size-5 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                  s === next ? 'bg-accent text-surface' : 'bg-surface text-ink-3'
                }`}
                aria-hidden
              >
                {i + 1}
              </span>
            )}
            <span className={s.done ? 'line-through decoration-ink-3/40' : ''}>{s.title}</span>
            <span className="sr-only">{s.done ? ' (done)' : s.optional ? ' (optional)' : ' (to do)'}</span>
          </li>
        ))}
      </ol>

      {next && (
        <p className="min-w-0 text-sm text-ink-2 lg:ml-auto lg:max-w-sm lg:text-right">
          {next.body}{' '}
          {next.action && (
            <Link href={next.action.href} className="font-medium whitespace-nowrap text-accent-ink underline-offset-4 hover:underline">
              {next.action.label} →
            </Link>
          )}
        </p>
      )}
    </section>
  );
}
