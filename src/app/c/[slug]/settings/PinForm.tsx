'use client';

import { useActionState } from 'react';
import { setKioskPin } from '../actions';

export function PinForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(setKioskPin.bind(null, slug), undefined);
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="pin" className="block text-sm font-medium">
          New 4-digit PIN
        </label>
        <input
          id="pin"
          name="pin"
          type="password"
          inputMode="numeric"
          pattern="\d{4}"
          maxLength={4}
          required
          autoComplete="off"
          className="mt-1 w-32 rounded-lg border border-zinc-300 px-3 py-2 tracking-widest"
        />
      </div>
      <button disabled={pending} className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50">
        Save PIN
      </button>
      {state?.ok && <p className="w-full text-sm text-green-700">{state.ok}</p>}
      {state?.error && <p className="w-full text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
