import { describe, expect, test } from 'vitest';
import { meetingCsvFilename, toCsv } from './csv';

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
