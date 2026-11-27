'use client';

import { useActionState, useState, useTransition } from 'react';
import { DrawnCheck, Spinner, btn, field, label } from '@/components/ui';
import { addOfficer, removeOfficer } from '../actions';

export function AddOfficerForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(addOfficer.bind(null, slug), undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1">
        <label htmlFor="officer-email" className={label}>
          Email
        </label>
        <input
          id="officer-email"
          name="email"
          type="email"
          required
          autoComplete="off"
          placeholder="officer@school.org"
          className={`${field} mt-1.5`}
        />
      </div>
      <div>
        <label htmlFor="officer-role" className={label}>
          Role
        </label>
        <select id="officer-role" name="role" className={`${field} mt-1.5 max-w-40 pr-8`}>
          <option value="officer">Officer</option>
          <option value="advisor">Advisor</option>
        </select>
      </div>
      <button disabled={pending} className={btn.dark}>
        {pending && <Spinner />}
        {pending ? 'Adding…' : 'Add'}
      </button>
      {state?.ok && (
        <p role="status" className="animate-fade-up flex w-full items-center gap-2 text-sm font-medium text-go-ink">
          <DrawnCheck />
          {state.ok}
        </p>
      )}
      {state?.error && (
        <p role="alert" className="flood-nudge w-full text-sm text-stop-ink">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function RemoveOfficerButton({ slug, email }: { slug: string; email: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error && <span className="mr-2 text-sm text-stop-ink">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Remove ${email} from this club's officers?`)) return;
          start(async () => setError((await removeOfficer(slug, email))?.error ?? null));
        }}
        className={`${btn.danger} opacity-60 group-hover:opacity-100 focus-visible:opacity-100`}
      >
        {pending ? 'Removing…' : 'Remove'}
      </button>
    </>
  );
}
