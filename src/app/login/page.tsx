import { Suspense } from 'react';
import { Archivo, Libre_Caslon_Display } from 'next/font/google';
import { Logo } from '@/components/ui';
import { LoginForm } from './LoginForm';
import { ScanBand } from './ScanBand';

// Display faces for this page only: a condensed black grotesk and a sharp
// display serif, mixed inside the headline.
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo' });
const caslon = Libre_Caslon_Display({ subsets: ['latin'], weight: '400', variable: '--font-caslon-display' });

const heavy = 'font-heavy font-black uppercase [font-stretch:72%] tracking-[-0.015em]';

export default function LoginPage() {
  return (
    <main className={`${archivo.variable} ${caslon.variable} flex flex-1 flex-col overflow-hidden`}>
      <header className="mx-auto flex w-full max-w-7xl items-center gap-2.5 px-6 py-6 sm:px-12">
        <Logo className="size-7" />
        <span className={`${heavy} text-xl leading-none`}>Club Check-In</span>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-x-12 gap-y-12 px-6 pt-4 pb-16 sm:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:pt-8 xl:gap-x-20 [grid-template-areas:'intro'_'form'_'features'] lg:[grid-template-areas:'intro_form'_'features_form']">
        <div className="[grid-area:intro] lg:self-end">
          <p className="rise font-serif text-[clamp(1.5rem,2.3vw,2rem)] leading-tight text-ink-2">
            Attendance for school clubs, <Underlined>no more filling out forms.</Underlined>
          </p>
          <h1 className="mt-4 text-[clamp(3.4rem,8vw,8.25rem)] leading-[0.9]">
            <span className="sr-only">One scan and you&apos;re in.</span>
            <span aria-hidden className="rise block" style={{ '--i': 1 } as React.CSSProperties}>
              <span className={heavy}>One</span>
              <IdCard />
              <span className={heavy}>Scan</span>
            </span>
            <span aria-hidden className="rise block whitespace-nowrap" style={{ '--i': 2 } as React.CSSProperties}>
              <span className="font-serif tracking-[-0.02em] uppercase">&amp; You&apos;re </span>
              <span className={heavy}>In</span>
              <CheckDot />
            </span>
          </h1>
        </div>

        <Features />

        <section
          aria-labelledby="sign-in"
          className="rise rounded-2xl border border-line bg-surface p-7 shadow-float [grid-area:form] sm:p-8"
          style={{ '--i': 3 } as React.CSSProperties}
        >
          <h2 id="sign-in" className="font-serif text-3xl">
            Sign in
          </h2>
          <p className="mt-1 text-ink-2">For club officers and advisors.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
          <p className="mt-6 border-t border-line pt-5 text-sm text-ink-3">
            Not on a club&apos;s list yet? Ask your club advisor to add your school email.
          </p>
        </section>
      </div>

      <ScanBand />
    </main>
  );
}

// A phrase with one clean pen stroke drawn under it.
function Underlined({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-block whitespace-nowrap text-ink">
      {children}
      <svg aria-hidden viewBox="0 0 200 12" preserveAspectRatio="none" className="absolute top-[92%] left-0 h-[0.32em] w-[96%] overflow-visible">
        <path
          d="M2 8 C 50 3.5, 120 2.5, 198 6"
          pathLength={1}
          fill="none"
          strokeWidth="2.8"
          strokeLinecap="round"
          className="draw-path stroke-accent [animation-delay:600ms]"
        />
      </svg>
    </span>
  );
}

// The rebus picture between "One" and "Scan": a school ID with a scanner line on the barcode.
function IdCard() {
  const pattern = [3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 2];
  const bars: { x: number; w: number }[] = [];
  let x = 16;
  for (let i = 0; x < 106; i++) {
    const w = pattern[i % pattern.length];
    if (i % 2 === 0) bars.push({ x, w: Math.min(w, 108 - x) });
    x += w + 1;
  }
  return (
    <span className="mx-[0.1em] inline-block h-[0.74em] w-[1.18em] -rotate-6 align-[-0.04em] drop-shadow-[0_10px_18px_oklch(0.3_0.1_268/0.28)] transition-transform duration-500 ease-out hover:rotate-0">
      <svg viewBox="0 0 125 78" className="size-full">
        <rect width="125" height="78" rx="9" className="fill-accent" />
        <circle cx="23" cy="23" r="12" className="fill-surface" />
        <clipPath id="id-photo">
          <circle cx="23" cy="23" r="12" />
        </clipPath>
        <g clipPath="url(#id-photo)" className="fill-accent/70">
          <circle cx="23" cy="20" r="4.5" />
          <ellipse cx="23" cy="34" rx="9" ry="7" />
        </g>
        <rect x="42" y="14" width="50" height="6" rx="3" className="fill-surface/90" />
        <rect x="42" y="25" width="32" height="5" rx="2.5" className="fill-surface/50" />
        <rect x="10" y="43" width="105" height="26" rx="4" className="fill-surface" />
        {bars.map((b) => (
          <rect key={b.x} x={b.x} y="47" width={b.w} height="18" className="fill-ink" />
        ))}
        <rect x="4" y="55.2" width="117" height="2" rx="1" className="scan-hum fill-go" />
      </svg>
    </span>
  );
}

// The period after "In" is a check: you're checked in.
function CheckDot() {
  return (
    <svg viewBox="0 0 20 20" className="check-pop ml-[0.05em] inline-block size-[0.3em] align-baseline [animation-delay:500ms]">
      <circle cx="10" cy="10" r="10" className="fill-go" />
      <path d="M5.8 10.4l2.7 2.7 5.7-6.2" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="stroke-surface" />
    </svg>
  );
}

// What the app does, each with a small piece of the real UI.
function Features() {
  const items = [
    {
      title: 'Scan in at the door',
      body: 'School ID or typed name. Students never make an account.',
      token: (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2 py-1">
          <svg viewBox="0 0 40 18" className="h-[18px] w-10">
            {[0, 3, 5, 9, 11, 14, 18, 20, 23, 27, 29, 32, 35, 38].map((bx, i) => (
              <rect key={bx} x={bx} y="0" width={i % 3 === 0 ? 2 : 1.2} height="18" className="fill-ink" />
            ))}
            <rect x="-1" y="8.2" width="42" height="1.6" className="fill-go" />
          </svg>
          <svg viewBox="0 0 20 20" className="size-4">
            <circle cx="10" cy="10" r="10" className="fill-go" />
            <path d="M5.8 10.4l2.7 2.7 5.7-6.2" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="stroke-surface" />
          </svg>
        </span>
      ),
    },
    {
      title: 'A list for every meeting',
      body: 'Advisors see who came and export it to CSV.',
      token: (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-sm font-medium">
          <svg viewBox="0 0 20 20" className="size-4 text-accent">
            <path d="M10 3.5v9m0 0l-3.5-3.5M10 12.5l3.5-3.5M4 16h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          .csv
        </span>
      ),
    },
    {
      title: 'Stats for officers',
      body: 'See who’s coming back and who’s slipping.',
      token: (
        <span className="flex h-7 items-end gap-1">
          {[45, 70, 55, 85, 100].map((h, i) => (
            <span
              key={i}
              className={`bar-grow w-2 rounded-sm ${i === 4 ? 'bg-accent' : 'bg-accent/25'}`}
              style={{ height: `${h}%`, '--i': i + 8 } as React.CSSProperties}
            />
          ))}
        </span>
      ),
    },
  ];
  return (
    <ul className="divide-y divide-line border-y border-line [grid-area:features] lg:self-start">
      {items.map((it, i) => (
        <li
          key={it.title}
          className="rise grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-5 py-4"
          style={{ '--i': i + 4 } as React.CSSProperties}
        >
          <span aria-hidden className="flex">
            {it.token}
          </span>
          <span>
            <span className="block font-semibold tracking-tight">{it.title}</span>
            <span className="block text-ink-2">{it.body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
