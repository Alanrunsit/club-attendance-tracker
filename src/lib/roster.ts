import Papa from 'papaparse';
import { normalizeScan } from './normalize';

export type RosterRow = { line: number; first_name: string; last_name: string; id_code: string; grade: number | null };
export type RosterError = { line: number; message: string };

type Field = 'first_name' | 'last_name' | 'id_code' | 'grade';

// Header names compared after lowercasing and dropping spaces/underscores.
const HEADERS: Record<Field, string[]> = {
  first_name: ['firstname'],
  last_name: ['lastname'],
  id_code: ['id', 'idnumber', 'studentid', 'idcode'],
  grade: ['grade'],
};
const REQUIRED: [Field, string][] = [
  ['first_name', 'First Name'],
  ['last_name', 'Last Name'],
  ['id_code', 'ID Number'],
];

const headerKey = (h: string) => h.toLowerCase().replace(/[\s_]/g, '');

export function parseRoster(text: string): { rows: RosterRow[]; errors: RosterError[] } {
  const { data } = Papa.parse<string[]>(text.replace(/^﻿/, ''), { header: false });
  const [header = [], ...body] = data;

  const col = {} as Record<Field, number>;
  header.forEach((h, i) => {
    const key = headerKey(h);
    for (const field of Object.keys(HEADERS) as Field[]) {
      if (col[field] === undefined && HEADERS[field].includes(key)) col[field] = i;
    }
  });
  for (const [field, label] of REQUIRED) {
    if (col[field] === undefined) return { rows: [], errors: [{ line: 1, message: `Missing column: ${label}` }] };
  }

  const candidates: RosterRow[] = [];
  const errors: RosterError[] = [];
  body.forEach((cells, i) => {
    const line = i + 2;
    if (cells.every((c) => c.trim() === '')) return;
    const cell = (f: Field) => (col[f] === undefined ? '' : (cells[col[f]] ?? '').trim());
    const first_name = cell('first_name');
    const last_name = cell('last_name');
    const id_code = normalizeScan(cell('id_code'));
    const gradeText = cell('grade');
    const grade = gradeText === '' ? null : Number(gradeText);

    if (!first_name) errors.push({ line, message: 'Missing first name' });
    else if (!last_name) errors.push({ line, message: 'Missing last name' });
    else if (!id_code) errors.push({ line, message: 'Missing ID number' });
    else if (grade !== null && !(Number.isInteger(grade) && grade >= 9 && grade <= 12))
      errors.push({ line, message: 'Grade must be 9-12' });
    else candidates.push({ line, first_name, last_name, id_code, grade });
  });

  const linesById = new Map<string, number[]>();
  for (const r of candidates) linesById.set(r.id_code, [...(linesById.get(r.id_code) ?? []), r.line]);

  const rows: RosterRow[] = [];
  for (const r of candidates) {
    const lines = linesById.get(r.id_code)!;
    if (lines.length === 1) rows.push(r);
    else {
      const others = lines.filter((l) => l !== r.line).join(', ');
      errors.push({ line: r.line, message: `Duplicate ID ${r.id_code} (also on line ${others})` });
    }
  }
  errors.sort((a, b) => a.line - b.line);
  return { rows, errors };
}
