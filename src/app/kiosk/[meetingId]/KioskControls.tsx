'use client';

import { useActionState, useEffect, useState } from 'react';
import { endMeeting, unlockKiosk, type PinState } from './actions';

type Mode = 'end' | 'exit' | null;

// Officer controls along the bottom of the kiosk. Exit and End ask for the PIN.
export function KioskControls({
  meetingId,
  onDialogChange,
  sound,
  onSoundChange,
}: {
  meetingId: string;
  onDialogChange?: (open: boolean) => void;
  sound: boolean;
  onSoundChange: (on: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>(null);
  const [fullscreen, setFullscreen] = useState(true);

  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    update();
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  useEffect(() => onDialogChange?.(mode !== null), [mode, onDialogChange]);

  const quiet =
    'rounded-lg px-3 py-1.5 text-sm text-ink-3 transition-colors hover:bg-sunken hover:text-ink active:scale-[0.97]';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onSoundChange(!sound)} aria-pressed={sound} className={quiet}>
          {sound ? 'Sound on' : 'Sound off'}
        </button>
        {!fullscreen && (
          <button
            type="button"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            className={quiet}
          >
            Full screen
          </button>
        )}
      </div>
      <div className="flex items-center gap-1">
        <span className="mr-2 text-sm text-ink-3">Officers:</span>
        <button type="button" onClick={() => setMode('exit')} className={quiet}>
          Exit kiosk
        </button>
        <button type="button" onClick={() => setMode('end')} className={quiet}>
          End meeting
        </button>
      </div>
      {mode && <PinDialog key={mode} meetingId={meetingId} mode={mode} onCancel={() => setMode(null)} />}
    </div>
  );
}

function PinDialog({ meetingId, mode, onCancel }: { meetingId: string; mode: 'end' | 'exit'; onCancel: () => void }) {
  const fn = mode === 'end' ? endMeeting : unlockKiosk;
  const [state, action, pending] = useActionState<PinState, FormData>(fn.bind(null, meetingId), undefined);
  const label = mode === 'end' ? 'end meeting' : 'exit kiosk';
  const [attempt, setAttempt] = useState(0); // replays the wrong-PIN shake

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-title"
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <form action={action} onSubmit={() => setAttempt((n) => n + 1)} className="animate-fade-up w-full max-w-sm rounded-2xl bg-surface p-7 text-left shadow-float">
        <h2 id="pin-title" className="text-xl font-semibold tracking-tight">
          {mode === 'end' ? 'End this meeting?' : 'Leave kiosk mode?'}
        </h2>
        <p className="mt-1 text-ink-2">
          {mode === 'end'
            ? 'Check-ins stop and you go back to the club page. You can still add people by hand later.'
            : 'The meeting stays open, so you can come back to the kiosk from the club page.'}
        </p>
        <label htmlFor="kiosk-pin" className="mt-5 block text-sm font-medium">
          Officer PIN
        </label>
        <div key={state?.error ? attempt : 'ok'} className={state?.error ? 'flood-nudge' : ''}>
          <input
            id="kiosk-pin"
            name="pin"
            type="password"
            inputMode="numeric"
            maxLength={4}
            autoFocus
            autoComplete="off"
            data-pin-input
            className={`mt-1.5 w-full rounded-xl border-2 bg-surface px-3 py-3 text-center font-mono text-3xl tracking-[0.6em] focus:border-accent focus:outline-none ${
              state?.error ? 'border-stop' : 'border-line-strong'
            }`}
          />
        </div>
        {state?.error && <p className="mt-2 text-sm font-medium text-stop-ink">{state.error}</p>}
        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-lg border border-line-strong px-3 py-2.5 font-medium transition-[background-color,transform] duration-150 select-none hover:bg-sunken active:scale-[0.97]"
          >
            Cancel
          </button>
          <button
            disabled={pending}
            aria-label={`Confirm ${label}`}
            className={`flex-1 rounded-lg px-3 py-2.5 font-medium text-surface transition-[background-color,transform] duration-150 select-none active:scale-[0.97] disabled:opacity-50 ${
              mode === 'end' ? 'bg-stop hover:bg-stop-ink' : 'bg-ink hover:bg-ink-2'
            }`}
          >
            {pending ? 'Checking…' : mode === 'end' ? 'End meeting' : 'Exit kiosk'}
          </button>
        </div>
      </form>
    </div>
  );
}
