export const SCHOOL_TIME_ZONE = 'America/New_York';

type Cell = string | number | null;

// Spreadsheet apps run cells starting with these as formulas; a student could
// type =HYPERLINK(...) as their name. Prefixing with ' keeps it plain text.
const FORMULA_START = /^[=+\-@]/;

function cell(value: Cell): string {
  if (value === null) return '';
  let s = String(value);
  if (typeof value === 'string' && FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: Cell[][]): string {
  return [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

// YYYY-MM-DD in the school's time zone.
export function schoolDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SCHOOL_TIME_ZONE }).format(new Date(iso));
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function meetingCsvFilename(clubSlug: string, openedAt: string, title: string): string {
  return `${clubSlug}-${schoolDate(openedAt)}-${slugify(title)}.csv`;
}

// "YYYY-MM-DD HH:MM" (24-hour) in the school's time zone. Sheets reads it as a date-time.
export function schoolDateTime(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SCHOOL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

export type MeetingCsvRow = {
  first_name: string;
  last_name: string;
  grade: number | null;
  id_code: string | null;
  checked_in_at: string;
  method: 'scan' | 'name' | 'manual';
};

// One meeting's attendance for the advisor. ID numbers only when asked for.
export function meetingCsv(rows: MeetingCsvRow[], includeIds: boolean): string {
  const headers = ['First Name', 'Last Name', 'Grade', 'Checked In At', 'Method'];
  if (includeIds) headers.push('ID Number');
  const sorted = [...rows].sort(
    (a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name),
  );
  return toCsv(
    headers,
    sorted.map((r) => {
      const row: (string | number | null)[] = [
        r.first_name,
        r.last_name,
        r.grade ?? 'Guest',
        schoolDateTime(r.checked_in_at),
        r.method,
      ];
      if (includeIds) row.push(r.id_code);
      return row;
    }),
  );
}
