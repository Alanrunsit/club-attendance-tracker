import { describe, expect, test } from 'vitest';
import { hashPin, isValidPin, verifyPin } from './pin';

describe('kiosk PIN', () => {
  test('must be exactly 4 digits', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
    expect(isValidPin('12345')).toBe(false);
  });

  test('hash round-trips and wrong PIN fails', async () => {
    const stored = await hashPin('4321');
    expect(stored).toMatch(/^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
    expect(stored).not.toContain('4321');
    expect(await verifyPin('4321', stored)).toBe(true);
    expect(await verifyPin('1234', stored)).toBe(false);
  });

  test('a malformed stored hash never verifies', async () => {
    expect(await verifyPin('1234', 'garbage')).toBe(false);
  });
});
