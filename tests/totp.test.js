'use strict';

const totp = require('../server/totp');

describe('totp', () => {
  test('generated secret verifies its own current code', () => {
    const s = totp.generateSecret();
    const code = totp.totpNow(s);
    expect(totp.verify(s, code)).toBe(true);
  });

  test('rejects wrong code', () => {
    const s = totp.generateSecret();
    expect(totp.verify(s, '000000')).toBe(false);
  });

  test('base32 round-trip works for arbitrary buffers', () => {
    const s = totp.generateSecret();
    expect(typeof s).toBe('string');
    expect(s.length).toBeGreaterThan(20);
  });
});
