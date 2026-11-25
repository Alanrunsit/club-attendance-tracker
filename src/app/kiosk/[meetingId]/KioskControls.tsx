'use client';

import { useActionState, useEffect, useState } from 'react';
import { endMeeting, unlockKiosk, type PinState } from './actions';

type Mode = 'end' | 'exit' | null;

// Officer-only buttons at the bottom of the kiosk. Both ask for the PIN.
export function KioskControls({ meetingId, onDialogChange }: { meetingId: string; onDialogChange?: (open: boolean) => void }) {
  const [mode, setMode] = useState<Mode>(null);
  const [fullscreen, setFullscreen] = useState(true);

  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    update();
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  useEffect(() => onDialogChange?.(mode !== null), [mode, onDialogChange]);

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
      {!fullscreen && (
        <button
          type="button"
          onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-zinc-700"
        >
          Return to full screen
        </button>
      )}
      <button type="button" onClick={() => setMode('exit')} className="rounded-lg px-3 py-1.5 text-zinc-500 hover:text-zinc-800">
        Exit kiosk
      </button>
      <button type="button" onClick={() => setMode('end')} className="rounded-lg px-3 py-1.5 text-zinc-500 hover:text-zinc-800">
        End meeting
      </button>
      {mode && <PinDialog key={mode} meetingId={meetingId} mode={mode} onCancel={() => setMode(null)} />}
    </div>
  );
}

function PinDialog({ meetingId, mode, onCancel }: { meetingId: string; mode: 'end' | 'exit'; onCancel: () => void }) {
  const fn = mode === 'end' ? endMeeting : unlockKiosk;
  const [state, action, pending] = useActionState<PinState, FormData>(fn.bind(null, meetingId), undefined);
  const label = mode === 'end' ? 'end meeting' : 'exit kiosk';

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-6" role="dialog" aria-modal="true">
      <form action={action} className="w-full max-w-xs rounded-2xl bg-white p-6 text-left shadow-xl">
        <h2 className="text-lg font-semibold">{mode === 'end' ? 'End this meeting?' : 'Leave kiosk mode?'}</h2>
        <p className="mt-1 text-sm text-zinc-600">
          {mode === 'end' ? 'No more check-ins after this.' : 'The meeting stays open.'}
        </p>
        <label htmlFor="kiosk-pin" className="mt-4 block text-sm font-medium">
          Officer PIN
        </label>
        <input
          id="kiosk-pin"
          name="pin"
          type="password"
          inputMode="numeric"
          maxLength={4}
          autoFocus
          autoComplete="off"
          data-pin-input
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-center text-2xl tracking-[0.5em]"
        />
        {state?.error && <p className="mt-2 text-sm font-medium text-red-700">{state.error}</p>}
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-lg border border-zinc-300 px-3 py-2">
            Cancel
          </button>
          <button
            disabled={pending}
            aria-label={`Confirm ${label}`}
            className="flex-1 rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white disabled:opacity-50"
          >
            {mode === 'end' ? 'End' : 'Exit'}
          </button>
        </div>
      </form>
    </div>
  );
}
