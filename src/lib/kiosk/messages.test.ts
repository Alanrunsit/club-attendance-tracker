import { describe, expect, it } from 'vitest';
import { cardFor, errorCard, RETRY_CARD } from './messages';

const maya = { id: 's1', first_name: 'Maya', last_name: 'Chen' };

describe('cardFor', () => {
  it('green welcome back for a fresh check-in', () => {
    expect(cardFor({ status: 'checked_in', student: maya })).toEqual({ tone: 'green', text: 'Welcome back, Maya Chen.' });
  });

  it('green welcome (no "back") for someone who just registered', () => {
    expect(cardFor({ status: 'checked_in', student: maya }, { isNew: true })).toEqual({
      tone: 'green',
      text: 'Welcome, Maya Chen.',
    });
  });

  it('yellow for a repeat scan', () => {
    expect(cardFor({ status: 'already_checked_in', student: maya })).toEqual({
      tone: 'yellow',
      text: "Maya, you're already checked in.",
    });
  });

  it('blue prompt for an unknown code', () => {
    expect(cardFor({ status: 'unknown_code', student: null })).toEqual({ tone: 'blue', text: 'New here? Enter your name.' });
  });
});

describe('errorCard', () => {
  it('explains a closed meeting', () => {
    expect(errorCard(new Error('meeting_closed'))).toEqual({ tone: 'red', text: 'This meeting has ended. Not saved.' });
  });

  it('falls back to a generic message', () => {
    expect(errorCard(new Error('boom')).tone).toBe('red');
  });

  it('retry card uses the exact kiosk copy', () => {
    expect(RETRY_CARD).toEqual({ tone: 'red', text: 'Not saved, retrying' });
  });
});
