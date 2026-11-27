import type { CheckInResult } from '../types';

// Exact kiosk copy lives here so the UI and tests agree on it.
// A card shows `lead` small and `title` large; read together they make one
// sentence (cardText), which is what screen readers and tests see.

export type CardTone = 'green' | 'yellow' | 'blue' | 'red';
export type Card = {
  tone: CardTone;
  lead: string;
  title: string;
  // true when the title is a person's name (shown huge); false for messages.
  isName: boolean;
  tag?: string;
};

export const cardText = (c: Card) => `${c.lead} ${c.title}`;

export const RETRY_CARD: Card = { tone: 'red', lead: 'Not saved yet.', title: 'Retrying, keep scanning.', isName: false };

export function cardFor(r: CheckInResult, opts: { isNew?: boolean } = {}): Card {
  if (r.status === 'unknown_code' || !r.student) {
    return { tone: 'blue', lead: 'New here?', title: 'Enter your name.', isName: false };
  }
  const { first_name: first, last_name: last } = r.student;
  if (r.status === 'already_checked_in') return { tone: 'yellow', lead: "You're already in,", title: first, isName: true };
  if (opts.isNew) return { tone: 'blue', lead: 'Welcome,', title: `${first} ${last}`, isName: true, tag: 'First check-in' };
  return { tone: 'green', lead: 'Welcome back,', title: `${first} ${last}`, isName: true };
}

export function errorCard(e: unknown): Card {
  const code = e instanceof Error ? e.message : '';
  const title =
    code === 'meeting_closed'
      ? 'This meeting has ended.'
      : code === 'not_officer'
        ? "You're not an officer of this club."
        : 'Something went wrong. Scan again.';
  return { tone: 'red', lead: 'Not saved.', title, isName: false };
}
