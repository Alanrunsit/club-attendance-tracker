import { describe, expect, test } from 'vitest';
import { meetingCsv, meetingCsvFilename, schoolDateTime, toCsv } from './csv';

describe('toCsv', () => {
  test('quotes commas, quotes, and newlines; CRLF line endings', () => {
    expect(toCsv(['Name', 'Note'], [['Chen, Maya', 'said "hi"'], ['Leo', 'a\nb'], ['Ana', null], ['Bo', 10]])).toBe(
      'Name,Note\r\n"Chen, Maya","said ""hi"""\r\nLeo,"a\nb"\r\nAna,\r\nBo,10\r\n',
    );
  });

  test('neutralizes spreadsheet formulas typed as names', () => {
    expect(toCsv(['Name'], [['=SUM(A1)'], ['+1'], ['@cmd'], ['-2']])).toBe("Name\r\n'=SUM(A1)\r\n'+1\r\n'@cmd\r\n'-2\r\n");
  });
});

describe('meetingCsvFilename', () => {
  test('slugs the title and uses the school-local date', () => {
    // 02:00 UTC on Oct 30 is 10pm Oct 29 in New Jersey.
    expect(meetingCsvFilename('code-club', '2026-10-30T02:00:00Z', 'Weekly Meeting!')).toBe(
      'code-club-2026-10-29-weekly-meeting.csv',
    );
  });
});

describe('schoolDateTime', () => {
  test('YYYY-MM-DD HH:MM in the school time zone, 24-hour', () => {
    expect(schoolDateTime('2026-10-29T19:05:00Z')).toBe('2026-10-29 15:05');
    expect(schoolDateTime('2026-10-30T02:00:00Z')).toBe('2026-10-29 22:00');
  });
});

describe('meetingCsv', () => {
  const rows = [
    { first_name: 'Maya', last_name: 'Chen', grade: 10, id_code: '00123', checked_in_at: '2026-10-29T19:05:00Z', method: 'scan' as const },
    { first_name: 'Sam', last_name: 'Patel', grade: null, id_code: null, checked_in_at: '2026-10-29T19:07:00Z', method: 'name' as const },
  ];

  test('fixed columns, no ID numbers by default', () => {
    expect(meetingCsv(rows, false)).toBe(
      'First Name,Last Name,Grade,Checked In At,Method\r\n' +
        'Maya,Chen,10,2026-10-29 15:05,scan\r\n' +
        'Sam,Patel,Guest,2026-10-29 15:07,name\r\n',
    );
  });

  test('ID Number goes last when asked for, leading zeros kept', () => {
    const csv = meetingCsv(rows, true);
    expect(csv.split('\r\n')[0]).toBe('First Name,Last Name,Grade,Checked In At,Method,ID Number');
    expect(csv.split('\r\n')[1]).toBe('Maya,Chen,10,2026-10-29 15:05,scan,00123');
    expect(csv.split('\r\n')[2]).toBe('Sam,Patel,Guest,2026-10-29 15:07,name,');
  });

  test('sorted by last name, then first name', () => {
    const csv = meetingCsv([rows[1], rows[0]], false);
    expect(csv.split('\r\n')[1]).toMatch(/^Maya,Chen/);
  });
});
