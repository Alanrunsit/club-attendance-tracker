import { describe, expect, test } from 'vitest';
import { parseRoster } from './roster';

describe('parseRoster', () => {
  test('parses a Sheets export with BOM, CRLF, quotes, and a "Student ID" header', () => {
    const csv = '﻿First Name,Last Name,Student ID,Grade\r\n"Chen, Jr.",Maya,00123,10\r\n';
    const { rows, errors } = parseRoster(csv);
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ line: 2, first_name: 'Chen, Jr.', last_name: 'Maya', id_code: '00123', grade: 10 }]);
  });

  test('accepts header variants: first_name, LASTNAME, id', () => {
    const { rows } = parseRoster('first_name,LASTNAME,id\nLeo,Park,555\n');
    expect(rows).toEqual([{ line: 2, first_name: 'Leo', last_name: 'Park', id_code: '555', grade: null }]);
  });

  test('missing ID column → single error, no rows', () => {
    expect(parseRoster('First Name,Last Name\nLeo,Park\n')).toEqual({
      rows: [],
      errors: [{ line: 1, message: 'Missing column: ID Number' }],
    });
  });

  test('blank grade → null; grade 7 → error', () => {
    const { rows, errors } = parseRoster('First Name,Last Name,ID,Grade\nA,B,1,\nC,D,2,7\n');
    expect(rows.map((r) => r.grade)).toEqual([null]);
    expect(errors).toEqual([{ line: 3, message: 'Grade must be 9-12' }]);
  });

  test('missing names and IDs are row errors', () => {
    const { rows, errors } = parseRoster('First Name,Last Name,ID\n,B,1\nA,,2\nA,B,  \n');
    expect(rows).toEqual([]);
    expect(errors).toEqual([
      { line: 2, message: 'Missing first name' },
      { line: 3, message: 'Missing last name' },
      { line: 4, message: 'Missing ID number' },
    ]);
  });

  test('duplicate ID flags both lines', () => {
    const { rows, errors } = parseRoster('First Name,Last Name,ID\nA,B,9\nC,D,9\nE,F,10\n');
    expect(rows.map((r) => r.id_code)).toEqual(['10']);
    expect(errors).toEqual([
      { line: 2, message: 'Duplicate ID 9 (also on line 3)' },
      { line: 3, message: 'Duplicate ID 9 (also on line 2)' },
    ]);
  });
});
