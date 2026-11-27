import Link from 'next/link';
import { eyebrow, panel } from '@/components/ui';

export type SetupStep = {
  id: string;
  title: string;
  body: string;
  done: boolean;
  optional?: boolean;
  action?: { href: string; label: string };
};

// First-run guide on club home. Ticks off as each step is done and goes away
// once the required ones are.
export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  return (
    <section aria-labelledby="setup-title" className={`${panel} overflow-hidden`}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-6 pt-5 pb-4">
        <div>
          <p className={eyebrow}>Getting started</p>
          <h2 id="setup-title" className="mt-1 text-lg font-semibold tracking-tight">
            Get your club ready for check-in
          </h2>
        </div>
        <div className="flex items-center gap-3 text-sm text-ink-2">
          <span className="tabular-nums">
            {done} of {steps.length} done
          </span>
          <span className="h-1.5 w-28 overflow-hidden rounded-full bg-sunken" aria-hidden>
            <span
              className="block h-full rounded-full bg-go transition-[width] duration-500 ease-out"
              style={{ width: `${(done / steps.length) * 100}%` }}
            />
          </span>
        </div>
      </div>
      <ol className="grid border-t border-line md:grid-cols-4">
        {steps.map((s, i) => {
          const isNext = s === next;
          return (
            <li
              key={s.id}
              data-testid={`setup-${s.id}`}
              data-done={s.done || undefined}
              className={`relative flex flex-col gap-2 border-line px-6 py-5 not-last:border-b md:not-last:border-r md:not-last:border-b-0 ${
                isNext ? 'bg-accent-soft/60' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                {s.done ? (
                  <span className="flex size-6 items-center justify-center rounded-full bg-go text-surface" aria-hidden>
                    <svg viewBox="0 0 16 16" className="size-3.5">
                      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                ) : (
                  <span
                    className={`flex size-6 items-center justify-center rounded-full border-2 text-xs font-semibold tabular-nums ${
                      isNext ? 'border-accent text-accent-ink' : 'border-line-strong text-ink-3'
                    }`}
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                )}
                <h3 className={`font-medium ${s.done ? 'text-ink-2 line-through decoration-ink-3/50' : ''}`}>
                  {s.title}
                  <span className="sr-only">{s.done ? ' (done)' : ' (to do)'}</span>
                </h3>
                {s.optional && !s.done && <span className="text-xs text-ink-3">Optional</span>}
              </div>
              <p className="text-sm text-ink-2">{s.body}</p>
              {!s.done && s.action && (
                <Link
                  href={s.action.href}
                  className={`mt-auto inline-flex w-fit items-center gap-1 pt-1 text-sm font-medium ${
                    isNext ? 'text-accent-ink hover:underline' : 'text-ink-2 hover:text-ink hover:underline'
                  } underline-offset-4`}
                >
                  {s.action.label}
                  <span aria-hidden>→</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
