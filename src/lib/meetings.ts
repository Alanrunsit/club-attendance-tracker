import { SCHOOL_TIME_ZONE } from './csv';

export type MeetingKind = 'meeting' | 'event';

// "Meeting, Wed Oct 29" in the school's time zone.
export function defaultMeetingTitle(now: Date, kind: MeetingKind = 'meeting'): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SCHOOL_TIME_ZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${kind === 'event' ? 'Event' : 'Meeting'}, ${get('weekday')} ${get('month')} ${get('day')}`;
}
