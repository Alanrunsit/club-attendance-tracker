'use client';

import { useActionState } from 'react';
import { createClub } from './actions';
import { btn, field, label, panel } from '@/components/ui';

export function CreateClubForm() {
  const [state, action, pending] = useActionState(createClub, undefined);
  return (
    <form action={action} className={`${panel} mt-8 space-y-4 p-6`}>
      <div>
        <label htmlFor="club-name" className={label}>
          Club name
        </label>
        <input
          id="club-name"
          name="name"
          required
          maxLength={80}
          autoFocus
          placeholder="Robotics Club"
          className={`${field} mt-1.5`}
        />
      </div>
      {state?.error && <p role="alert" className="text-sm text-stop-ink">{state.error}</p>}
      <button disabled={pending} className={btn.primary}>
        Create club
      </button>
    </form>
  );
}
