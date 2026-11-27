'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DrawnCheck } from './ui';

type Toast = { id: number; text: string; leaving: boolean };

const SHOW_MS = 2400;
const LEAVE_MS = 220;

// A small kiosk-style confirmation that pops up from the bottom and goes away
// on its own. Returns the element to render and a function to show a message.
export function useToast(): [React.ReactNode, (text: string) => void] {
  const [toast, setToast] = useState<Toast | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const seq = useRef(0);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const show = useCallback((text: string) => {
    timers.current.forEach(clearTimeout);
    const id = ++seq.current;
    setToast({ id, text, leaving: false });
    timers.current = [
      setTimeout(() => setToast((t) => (t?.id === id ? { ...t, leaving: true } : t)), SHOW_MS - LEAVE_MS),
      setTimeout(() => setToast((t) => (t?.id === id ? null : t)), SHOW_MS),
    ];
  }, []);

  const node = (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {toast && (
        <p
          key={toast.id}
          data-leaving={toast.leaving || undefined}
          className="toast-in flex items-center gap-2.5 rounded-full bg-ink py-2 pr-5 pl-2 font-medium text-surface shadow-float"
        >
          <DrawnCheck className="size-6" />
          {toast.text}
        </p>
      )}
    </div>
  );
  return [node, show];
}
