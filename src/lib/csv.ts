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
