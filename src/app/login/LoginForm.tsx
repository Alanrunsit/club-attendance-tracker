'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase/client';

export function LoginForm() {
  const linkError = useSearchParams().get('error') === 'link';
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const callback = () => `${window.location.origin}/auth/callback`;

  async function google() {
    await createBrowserClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback() } });
  }

  async function emailLink(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    const { error } = await createBrowserClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: callback() },
    });
    setState(error ? 'error' : 'sent');
  }

  return (
    <div className="mt-6 space-y-6">
      {linkError && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">That sign-in link didn&apos;t work. Try again.</p>
      )}
      <button
        type="button"
        onClick={google}
        className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 font-medium text-white hover:bg-zinc-700"
      >
        Sign in with Google
      </button>
      <div className="flex items-center gap-3 text-xs text-zinc-400">
        <span className="h-px flex-1 bg-zinc-200" />
        or
        <span className="h-px flex-1 bg-zinc-200" />
      </div>
      {state === 'sent' ? (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Check {email.trim()} for a sign-in link.</p>
      ) : (
        <form onSubmit={emailLink} className="space-y-3">
          <label className="block text-sm font-medium" htmlFor="email">
            School email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2"
          />
          <button
            type="submit"
            disabled={state === 'sending'}
            className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 font-medium hover:bg-zinc-50 disabled:opacity-50"
          >
            Email me a sign-in link
          </button>
          {state === 'error' && <p className="text-sm text-red-700">Couldn&apos;t send the link. Try again.</p>}
        </form>
      )}
    </div>
  );
}
