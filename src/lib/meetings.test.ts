import { describe, expect, it } from 'vitest';
import { defaultMeetingTitle } from './meetings';

describe('defaultMeetingTitle', () => {
  it('formats as "Meeting, Ddd Mmm D"', () => {
    expect(defaultMeetingTitle(new Date('2026-10-29T19:00:00Z'))).toBe('Meeting, Thu Oct 29');
  });

  it('uses the school time zone, not UTC', () => {
    // 01:30 UTC on Oct 30 is still the evening of Oct 29 in New York.
    expect(defaultMeetingTitle(new Date('2026-10-30T01:30:00Z'))).toBe('Meeting, Thu Oct 29');
  });

  it('does not zero-pad the day', () => {
    expect(defaultMeetingTitle(new Date('2026-11-04T17:00:00Z'))).toBe('Meeting, Wed Nov 4');
  });

  it('says Event for events', () => {
    expect(defaultMeetingTitle(new Date('2026-10-31T17:00:00Z'), 'event')).toBe('Event, Sat Oct 31');
  });
});
