'use client';

import { useEffect, useRef, useState } from 'react';

// The door, in one strip: ID barcodes slide past a scanner window, and each one
// that crosses it adds to the "checked in" count. Decorative, so it's aria-hidden.

const CHUNK = 120; // barcode width
const PITCH = 200; // barcode + gap
const SPEED = 64; // px per second
const PATTERNS = 6; // distinct barcodes before the strip repeats
const LOOP = PITCH * PATTERNS;
const COUNT = 26; // enough to cover very wide screens plus one loop
const WINDOW = 168; // scanner window width
const START = 17;

const mod = (a: number, n: number) => ((a % n) + n) % n;

// Deterministic bar layouts so server and client render the same strip.
const BARCODES = Array.from({ length: PATTERNS }, (_, p) => {
  const bars: { x: number; w: number }[] = [];
  let seed = 7 + p * 31;
  let x = 0;
  let on = true;
  while (x < CHUNK) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const w = 1 + (seed % 4);
    if (on) bars.push({ x, w: Math.min(w, CHUNK - x) });
    x += w + (on ? 0 : 1);
    on = !on;
  }
  return bars;
});

function Track({ trackRef, className }: { trackRef: React.RefObject<HTMLDivElement | null>; className: string }) {
  return (
    <div ref={trackRef} className="absolute inset-y-0 left-0 flex items-center will-change-transform">
      {Array.from({ length: COUNT }, (_, i) => (
        <svg key={i} width={CHUNK} height="56" viewBox={`0 0 ${CHUNK} 56`} className="shrink-0" style={{ marginRight: PITCH - CHUNK }}>
          {BARCODES[i % PATTERNS].map((b) => (
            <rect key={b.x} x={b.x} y="0" width={b.w} height="56" className={className} />
          ))}
        </svg>
      ))}
    </div>
  );
}

export function ScanBand() {
  const band = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const faint = useRef<HTMLDivElement>(null);
  const sharp = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(START);

  useEffect(() => {
    const bandEl = band.current!;
    const winEl = win.current!;
    let wc = 0; // window center, px from the band's left edge
    const measure = () => {
      const b = bandEl.getBoundingClientRect();
      const w = winEl.getBoundingClientRect();
      wc = w.left + w.width / 2 - b.left;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bandEl);

    // Distance travelled that puts a barcode dead center in the window.
    const centered = mod(CHUNK / 2 - wc, PITCH);
    const place = (d: number) => {
      const t = `translate3d(${-mod(d, LOOP)}px,0,0)`;
      faint.current!.style.transform = t;
      sharp.current!.style.transform = t;
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      place(centered);
      return () => ro.disconnect();
    }

    // Start a little before the first barcode reaches the window.
    const d0 = centered - PITCH * 0.6;
    let start = 0;
    let scans = Math.floor((d0 + wc - CHUNK / 2) / PITCH);
    let raf = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const d = d0 + ((now - start) / 1000) * SPEED;
      place(d);
      const n = Math.floor((d + wc - CHUNK / 2) / PITCH);
      if (n > scans) {
        scans = n;
        winEl.classList.remove('scan-hit');
        void winEl.offsetWidth; // restart the flash
        winEl.classList.add('scan-hit');
        setCount((c) => (c >= 48 ? START : c + 1));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const corner = 'absolute size-4 border-current';
  return (
    <div
      ref={band}
      aria-hidden
      className="relative h-28 shrink-0 overflow-hidden border-t border-line [--wx:30%] [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)] sm:[--wx:50%]"
    >
      <Track trackRef={faint} className="fill-accent/20" />
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(14px calc(100% - var(--wx) - ${WINDOW / 2}px) 14px calc(var(--wx) - ${WINDOW / 2}px))` }}
      >
        <Track trackRef={sharp} className="fill-ink" />
      </div>

      {/* Laser across the whole strip. */}
      <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-go/50" />

      {/* Scanner window. */}
      <div
        ref={win}
        className="absolute inset-y-3.5 -translate-x-1/2 rounded-md text-accent"
        style={{ left: 'var(--wx)', width: WINDOW }}
      >
        <span className={`${corner} top-0 left-0 rounded-tl-md border-t-2 border-l-2`} />
        <span className={`${corner} top-0 right-0 rounded-tr-md border-t-2 border-r-2`} />
        <span className={`${corner} bottom-0 left-0 rounded-bl-md border-b-2 border-l-2`} />
        <span className={`${corner} right-0 bottom-0 rounded-br-md border-r-2 border-b-2`} />
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-go shadow-[0_0_12px_2px_oklch(0.57_0.15_152/0.5)]" />
      </div>

      {/* What each scan does. */}
      <div
        className="absolute top-1/2 flex -translate-y-1/2 items-center gap-2 rounded-full border border-line bg-surface py-1.5 pr-3.5 pl-1.5 text-sm font-medium shadow-raised"
        style={{ left: `calc(var(--wx) + ${WINDOW / 2 + 16}px)` }}
      >
        <svg key={count} viewBox="0 0 20 20" className="check-pop size-5">
          <circle cx="10" cy="10" r="10" className="fill-go" />
          <path d="M5.8 10.4l2.7 2.7 5.7-6.2" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="stroke-surface" />
        </svg>
        <span className="inline-flex overflow-hidden tabular-nums">
          <span key={count} className="tick-in">
            {count}
          </span>
        </span>
        <span className="text-ink-2">checked in</span>
      </div>
    </div>
  );
}
