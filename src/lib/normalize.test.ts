import { describe, expect, test } from 'vitest';
import { normalizeName, normalizeScan } from './normalize';

describe('normalizeScan', () => {
  test('trims scanner noise', () => {
    expect(normalizeScan('  12345\r')).toBe('12345');
    expect(normalizeScan('12345\t\n')).toBe('12345');
  });
  test('keeps leading zeros and letters', () => {
    expect(normalizeScan('00123')).toBe('00123');
    expect(normalizeScan('S00123A')).toBe('S00123A');
  });
  test('returns null for empty input', () => {
    expect(normalizeScan('   ')).toBeNull();
    expect(normalizeScan('')).toBeNull();
  });
});

describe('normalizeName', () => {
  test('lowercases, trims, and collapses spaces', () => {
    expect(normalizeName(' Maya   Chen ')).toBe('maya chen');
    expect(normalizeName('MAYA CHEN')).toBe('maya chen');
  });
});
