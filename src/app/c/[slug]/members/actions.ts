'use server';

import { refresh } from 'next/cache';
import { requireOfficer } from '@/lib/auth';

export type ImportResult = { created: number; updated: number } | { error: string };

type Row = { first_name: string; last_name: string; id_code: string; grade: number | null };

const isRow = (r: unknown): r is Row => {
  const x = r as Row;
  return (
    Boolean(x) &&
    typeof x.first_name === 'string' && x.first_name.trim() !== '' &&
    typeof x.last_name === 'string' && x.last_name.trim() !== '' &&
    typeof x.id_code === 'string' && x.id_code.trim() !== '' &&
    (x.grade === null || (Number.isInteger(x.grade) && x.grade >= 9 && x.grade <= 12))
  );
};

// Rows were checked by parseRoster() in the browser; check the shape again
// here since anyone can call a server action with anything.
export async function importRoster(slug: string, rows: Row[]): Promise<ImportResult> {
  const { supabase, club } = await requireOfficer(slug);
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 5000 || !rows.every(isRow)) {
    return { error: 'That roster has problems. Fix them and try again.' };
  }
  const clean = rows.map(({ first_name, last_name, id_code, grade }) => ({ first_name, last_name, id_code, grade }));
  const { data, error } = await supabase.rpc('import_roster', { p_club_id: club.id, p_rows: clean });
  if (error) return { error: "Couldn't import. Try again." };
  refresh();
  return data as { created: number; updated: number };
}
