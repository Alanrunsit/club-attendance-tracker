'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { DrawnCheck, Spinner, btn, field, label } from '@/components/ui';
import { setKioskPin } from '../actions';

export function PinForm({ slug, afterSave }: { slug: string; afterSave: string | null }) {
  const [state, action, pending] = useActionState(setKioskPin.bind(null, slug), undefined);
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="new-pin" className={label}>
          New 4-digit PIN
        </label>
        <input
          id="new-pin"
          name="pin"
          type="password"
          inputMode="numeric"
          pattern="\d{4}"
          maxLength={4}
          required
          autoComplete="off"
          className={`${field} mt-1.5 max-w-36 text-center font-mono text-lg tracking-[0.5em]`}
        />
      </div>
      <button disabled={pending} className={btn.primary}>
        {pending && <Spinner />}
        {pending ? 'Saving…' : 'Save PIN'}
      </button>
      {state?.ok && (
        <p role="status" className="animate-fade-up flex w-full flex-wrap items-center gap-2 text-sm font-medium text-go-ink">
          <DrawnCheck />
          {state.ok}
          {afterSave && (
            <Link href={afterSave} className="font-medium text-accent-ink underline-offset-4 hover:underline">
              Back to start your meeting →
            </Link>
          )}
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
