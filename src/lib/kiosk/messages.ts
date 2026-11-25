import type { CheckInResult } from '../types';

// Exact kiosk copy lives here so the UI and tests agree on it.

export type CardTone = 'green' | 'yellow' | 'blue' | 'red';
export type Card = { tone: CardTone; text: string };

export const RETRY_CARD: Card = { tone: 'red', text: 'Not saved, retrying' };

export function cardFor(r: CheckInResult, opts: { isNew?: boolean } = {}): Card {
  if (r.status === 'unknown_code' || !r.student) return { tone: 'blue', text: 'New here? Enter your name.' };
  const { first_name: first, last_name: last } = r.student;
  if (r.status === 'already_checked_in') return { tone: 'yellow', text: `${first}, you're already checked in.` };
  return { tone: 'green', text: opts.isNew ? `Welcome, ${first} ${last}.` : `Welcome back, ${first} ${last}.` };
}

export function errorCard(e: unknown): Card {
  const code = e instanceof Error ? e.message : '';
  if (code === 'meeting_closed') return { tone: 'red', text: 'This meeting has ended. Not saved.' };
  if (code === 'not_officer') return { tone: 'red', text: "Not saved. You're not an officer of this club." };
  return { tone: 'red', text: 'Something went wrong. Not saved.' };
}
