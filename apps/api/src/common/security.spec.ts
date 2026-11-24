process.env.APP_URL ??= 'http://localhost:3000';
process.env.DATABASE_URL ??= 'mysql://u:p@localhost:3306/db';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.SESSION_SECRET ??= 'unit-test-session-secret-at-least-32-chars';
process.env.REVALIDATE_SECRET ??= 'unit-test-revalidate';
process.env.S3_ACCESS_KEY_ID ??= 'x';
process.env.S3_SECRET_ACCESS_KEY ??= 'x';
process.env.S3_PUBLIC_BUCKET ??= 'p';
process.env.S3_PRIVATE_BUCKET ??= 'q';
process.env.S3_PUBLIC_BASE_URL ??= 'http://localhost:9000/p';

import { createHmac } from 'crypto';
/* eslint-disable @typescript-eslint/no-require-imports */
const { verifyStripeSignature } = require('../modules/finance/providers/stripe.provider');
const { signCsrf, validCsrf } = require('./auth/guards');
const { encryptString, decryptString } = require('./crypto.util');
const { detectFile } = require('../modules/storage/file-validation');

describe('Stripe webhook signature', () => {
  const secret = 'whsec_test';
  const body = Buffer.from('{"id":"evt_1"}');
  const now = 1_700_000_000;
  const sign = (t: number, b = body) => createHmac('sha256', secret).update(`${t}.${b.toString()}`).digest('hex');

  it('accepts a valid signature', () => {
    expect(verifyStripeSignature(secret, body, `t=${now},v1=${sign(now)}`, now)).toBe(true);
  });
  it('rejects a tampered body', () => {
    expect(verifyStripeSignature(secret, Buffer.from('{"id":"evt_2"}'), `t=${now},v1=${sign(now)}`, now)).toBe(false);
  });
  it('rejects replayed (stale) events', () => {
    expect(verifyStripeSignature(secret, body, `t=${now},v1=${sign(now)}`, now + 301)).toBe(false);
  });
  it('rejects missing header', () => {
    expect(verifyStripeSignature(secret, body, undefined, now)).toBe(false);
  });
});

describe('CSRF tokens', () => {
  it('validates signed tokens and rejects forged ones', () => {
    const t = signCsrf('nonce123');
    expect(validCsrf(t)).toBe(true);
    expect(validCsrf('nonce123.forgedsignature000000000000000000')).toBe(false);
    expect(validCsrf('garbage')).toBe(false);
  });
});

describe('encryption at rest', () => {
  it('round-trips and detects tampering', () => {
    const c = encryptString('account 1234567890');
    expect(decryptString(c)).toBe('account 1234567890');
    const parts = c.split('.');
    parts[3] = Buffer.from('tampered').toString('base64');
    expect(() => decryptString(parts.join('.'))).toThrow();
  });
});

describe('upload validation', () => {
  it('accepts real PNGs and rejects spoofed extensions', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    expect(detectFile(png, 'logo.png')?.mime).toBe('image/png');
    expect(detectFile(Buffer.from('<html><script>alert(1)</script>'), 'evil.png')).toBeNull();
    expect(detectFile(Buffer.from('<script>alert(1)</script>'), 'notes.txt')).toBeNull();
    expect(detectFile(Buffer.from('%PDF-1.7 ...'), 'doc.pdf')?.mime).toBe('application/pdf');
  });
});
