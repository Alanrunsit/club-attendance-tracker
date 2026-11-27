import { Suspense } from 'react';
import { Logo } from '@/components/ui';
import { LoginForm } from './LoginForm';

export default function LoginPage() {
  return (
    <main className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center gap-2 font-semibold tracking-tight">
          <Logo className="size-7" />
          Club Check-In
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="display text-4xl font-semibold">Sign in to run your club</h1>
          <p className="mt-3 text-ink-2">
            For club officers and advisors. Students don&apos;t need an account: they scan their school ID at the door.
          </p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
        <p className="text-sm text-ink-3">
          Not on a club&apos;s list yet? Ask your club advisor to add your school email.
        </p>
      </section>
      <KioskPreview />
    </main>
  );
}

// A still of the kiosk, so a new officer sees what the app does before signing in.
// Made-up names only.
function KioskPreview() {
  const arrivals = ['Ava N.', 'Leo M.', 'Sofia R.', 'Ethan K.'];
  return (
    <aside aria-hidden className="relative hidden overflow-hidden bg-accent p-12 lg:flex lg:flex-col lg:justify-center">
      <div className="absolute -top-40 -right-40 size-[36rem] rounded-full bg-surface/[0.06]" />
      <div className="absolute -bottom-56 -left-24 size-[30rem] rounded-full bg-surface/[0.05]" />
      <div className="relative mx-auto w-full max-w-lg">
        <div className="overflow-hidden rounded-2xl bg-paper shadow-float ring-1 ring-ink/10">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <div className="flex items-center gap-2">
              <Logo className="size-5" />
              <span className="text-sm font-semibold">Robotics Club</span>
              <span className="text-sm text-ink-3">Weekly meeting</span>
            </div>
            <div className="text-right leading-none">
              <span className="text-2xl font-semibold tabular-nums">23</span>
              <span className="ml-1 text-xs text-ink-3">checked in</span>
            </div>
          </div>
          <div className="relative bg-go px-6 py-12 text-center text-surface">
            <svg viewBox="0 0 48 48" className="mx-auto size-12">
              <circle cx="24" cy="24" r="22" className="fill-surface/20" />
              <path d="M14 25l7 7 14-15" fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-current" />
            </svg>
            <p className="mt-4 text-lg opacity-85">Welcome back,</p>
            <p className="display text-5xl font-semibold">Maya Chen</p>
          </div>
          <div className="flex items-center gap-2 px-5 py-3">
            <span className="text-[10px] font-semibold tracking-[0.08em] text-ink-3 uppercase">Just in</span>
            {arrivals.map((a) => (
              <span key={a} className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs">
                {a}
              </span>
            ))}
          </div>
        </div>
        <ul className="mt-10 space-y-3 text-lg text-surface">
          {[
            'Students scan their school ID, or type their name if they forgot it.',
            'Advisors get each meeting’s list with a CSV export.',
            'Officers see who’s coming and who’s slipping.',
          ].map((t) => (
            <li key={t} className="flex gap-3">
              <svg viewBox="0 0 20 20" className="mt-1 size-5 shrink-0">
                <path d="M5 10.5l3 3 7-7.5" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="stroke-surface/80" />
              </svg>
              {t}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
