'use client';

import { useActionState } from 'react';
import { createClub } from './actions';

export function CreateClubForm() {
  const [state, action, pending] = useActionState(createClub, undefined);
  return (
    <form action={action} className="mt-6 max-w-md space-y-4">
      <div>
        <label htmlFor="club-name" className="block text-sm font-medium">
          Club name
        </label>
        <input
          id="club-name"
          name="name"
          required
          maxLength={80}
          autoFocus
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
        />
      </div>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50">
        Create club
      </button>
    </form>
  );
}
