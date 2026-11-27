'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { btn, field, label } from '@/components/ui';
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
        {pending ? 'Saving…' : 'Save PIN'}
      </button>
      {state?.ok && (
        <p role="status" className="flex w-full items-center gap-2 text-sm text-go-ink">
          <svg viewBox="0 0 16 16" aria-hidden className="check-pop size-4">
            <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {state.ok}
          {afterSave && (
            <Link href={afterSave} className="font-medium text-accent-ink underline-offset-4 hover:underline">
              Back to start your meeting →
            </Link>
          )}
        </p>
      )}
      {state?.error && (
        <p role="alert" className="w-full text-sm text-stop-ink">
          {state.error}
        </p>
      )}
    </form>
  );
}
