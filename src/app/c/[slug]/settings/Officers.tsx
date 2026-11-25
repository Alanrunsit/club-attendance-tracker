'use client';

import { useActionState, useState, useTransition } from 'react';
import { addOfficer, removeOfficer } from '../actions';

export function AddOfficerForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(addOfficer.bind(null, slug), undefined);
  return (
    <form action={action} className="mt-5 flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1">
        <label htmlFor="officer-email" className="block text-sm font-medium">
          Email
        </label>
        <input
          id="officer-email"
          name="email"
          type="email"
          required
          autoComplete="off"
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
        />
      </div>
      <div>
        <label htmlFor="officer-role" className="block text-sm font-medium">
          Role
        </label>
        <select id="officer-role" name="role" className="mt-1 rounded-lg border border-zinc-300 px-3 py-2">
          <option value="officer">Officer</option>
          <option value="advisor">Advisor</option>
        </select>
      </div>
      <button disabled={pending} className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50">
        Add
      </button>
      {state?.ok && <p className="w-full text-sm text-green-700">{state.ok}</p>}
      {state?.error && <p className="w-full text-sm text-red-700">{state.error}</p>}
    </form>
  );
}

export function RemoveOfficerButton({ slug, email }: { slug: string; email: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error && <span className="mr-2 text-sm text-red-700">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Remove ${email} from this club's officers?`)) return;
          start(async () => setError((await removeOfficer(slug, email))?.error ?? null));
        }}
        className="text-sm text-zinc-500 hover:text-red-700 disabled:opacity-50"
      >
        Remove
      </button>
    </>
  );
}
