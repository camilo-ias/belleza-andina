import { randomBytes } from 'node:crypto';
import { SensitiveDataProtector } from './sensitive-data-protector.js';

const protector = () =>
  new SensitiveDataProtector(randomBytes(32), 'a-long-enough-pepper-value');

describe('SensitiveDataProtector', () => {
  it('encrypts and decrypts', () => {
    const p = protector();

    expect(p.decrypt(p.encrypt('24518934410'))).toBe('24518934410');
  });

  it('does not store the value in the clear', () => {
    const encrypted = protector().encrypt('24518934410');

    expect(encrypted.toString('utf8')).not.toContain('24518934410');
    expect(encrypted.toString('hex')).not.toContain(
      Buffer.from('24518934410').toString('hex'),
    );
  });

  it('produces a different ciphertext every time', () => {
    const p = protector();

    expect(p.encrypt('1234').equals(p.encrypt('1234'))).toBe(false);
  });

  it('refuses data encrypted with another key', () => {
    expect(() =>
      protector().decrypt(protector().encrypt('24518934410')),
    ).toThrow();
  });

  it('refuses data that was tampered with', () => {
    const p = protector();
    const encrypted = p.encrypt('24518934410');
    encrypted[encrypted.length - 1] ^= 1;

    expect(() => p.decrypt(encrypted)).toThrow();
  });

  it('hashes a document the same way every time, and differently per key', () => {
    const key = randomBytes(32);
    const a = new SensitiveDataProtector(key, 'a-long-enough-pepper-value');
    const b = new SensitiveDataProtector(key, 'another-long-enough-pepper');

    expect(a.hashDocument('43512987')).toBe(a.hashDocument('43512987'));
    expect(a.hashDocument('43512987')).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hashDocument('43512987')).not.toBe(a.hashDocument('43512988'));
    expect(a.hashDocument('43512987')).not.toBe(b.hashDocument('43512987'));
  });

  it('rejects a key of the wrong size', () => {
    expect(() => new SensitiveDataProtector(randomBytes(16), 'x')).toThrow(
      /32 bytes/,
    );
  });
});
