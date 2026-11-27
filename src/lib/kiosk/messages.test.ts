import { describe, expect, it } from 'vitest';
import { cardFor, cardText, errorCard, RETRY_CARD } from './messages';

const maya = { id: 's1', first_name: 'Maya', last_name: 'Chen' };

describe('cardFor', () => {
  it('green welcome back for a fresh check-in', () => {
    const c = cardFor({ status: 'checked_in', student: maya });
    expect(c).toMatchObject({ tone: 'green', title: 'Maya Chen', isName: true });
    expect(cardText(c)).toBe('Welcome back, Maya Chen');
  });

  it('blue welcome (no "back") with a first check-in tag for someone who just registered', () => {
    const c = cardFor({ status: 'checked_in', student: maya }, { isNew: true });
    expect(c).toMatchObject({ tone: 'blue', tag: 'First check-in' });
    expect(cardText(c)).toBe('Welcome, Maya Chen');
  });

  it('yellow for a repeat scan, first name only', () => {
    const c = cardFor({ status: 'already_checked_in', student: maya });
    expect(c).toMatchObject({ tone: 'yellow', title: 'Maya' });
    expect(cardText(c)).toBe("You're already in, Maya");
  });

  it('blue prompt for an unknown code', () => {
    const c = cardFor({ status: 'unknown_code', student: null });
    expect(c).toMatchObject({ tone: 'blue', isName: false });
    expect(cardText(c)).toBe('New here? Enter your name.');
  });
});

describe('errorCard', () => {
  it('explains a closed meeting', () => {
    expect(cardText(errorCard(new Error('meeting_closed')))).toBe('Not saved. This meeting has ended.');
  });

  it('falls back to a generic message', () => {
    expect(errorCard(new Error('boom'))).toMatchObject({ tone: 'red', isName: false });
  });

  it('retry card uses the exact kiosk copy', () => {
    expect(cardText(RETRY_CARD)).toBe('Not saved yet. Retrying, keep scanning.');
  });
});
