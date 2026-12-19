import { describe, expect, it } from 'vitest';
import { decryptSecret, deriveKey, encryptSecret } from './mfa-crypto.js';

describe('mfa-crypto', () => {
  const key = deriveKey('a-long-test-secret-a-long-test-secret');

  it('round-trips and never stores plain text', () => {
    const stored = encryptSecret(key, 'JBSWY3DPEHPK3PXP');
    expect(stored).not.toContain('JBSWY3DPEHPK3PXP');
    expect(decryptSecret(key, stored)).toBe('JBSWY3DPEHPK3PXP');
  });

  it('uses a fresh IV each time', () => {
    expect(encryptSecret(key, 'x')).not.toBe(encryptSecret(key, 'x'));
  });

  it('rejects tampering and the wrong key', () => {
    const parts = encryptSecret(key, 'secret').split('.');
    parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() => decryptSecret(key, parts.join('.'))).toThrow();
    expect(() =>
      decryptSecret(
        deriveKey('another-long-secret-another-long-secret'),
        encryptSecret(key, 'secret'),
      ),
    ).toThrow();
  });
});
