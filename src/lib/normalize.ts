// The barcode scanner types the card's code followed by Enter. Treat the code
// as opaque: strip surrounding whitespace/control chars, never touch the rest.
export function normalizeScan(raw: string): string | null {
  const code = raw.trim();
  return code === '' ? null : code;
}

// Must stay in sync with students.name_key in supabase/migrations/0001_schema.sql.
export function normalizeName(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase();
}
