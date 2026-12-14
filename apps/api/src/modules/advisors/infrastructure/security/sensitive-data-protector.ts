import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from 'node:crypto';

const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Protects the personal data the law asks us to protect (Ley 1581):
 *
 * - `hashDocument` gives a stable value to look a person up and to enforce
 *   "one person, one code" with a unique constraint, without storing the
 *   number in the clear. It is a keyed hash (HMAC), so a leaked table cannot
 *   be reversed by trying every possible document number.
 * - `encrypt` / `decrypt` store the numbers with AES-256-GCM. The result is
 *   `iv | auth tag | ciphertext`; a fresh iv makes every encryption different.
 *
 * The keys come from environment variables, never from the code.
 */
export class SensitiveDataProtector {
  constructor(
    private readonly key: Buffer,
    private readonly pepper: string,
  ) {
    if (key.length !== KEY_LENGTH) {
      throw new Error(`The encryption key must be ${KEY_LENGTH} bytes`);
    }
  }

  hashDocument(number: string): string {
    return createHmac('sha256', this.pepper)
      .update(`document:${number}`)
      .digest('hex');
  }

  encrypt(plain: string): Buffer {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([
      cipher.update(plain, 'utf8'),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  }

  /** Throws if the data was altered or encrypted with another key. */
  decrypt(data: Buffer): string {
    const iv = data.subarray(0, IV_LENGTH);
    const tag = data.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const encrypted = data.subarray(IV_LENGTH + TAG_LENGTH);
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8');
  }
}
