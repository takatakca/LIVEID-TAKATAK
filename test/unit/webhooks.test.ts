import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';
import { backoffMs, eventBody } from '../../src/webhooks/delivery.js';
import { computeSignature, signatureHeader, verifyWebhookSignature } from '../../src/webhooks/signature.js';
import { isBlockedAddress, safeLookup, validateWebhookUrl } from '../../src/webhooks/ssrf.js';
import { testEnv } from '../helpers/env.js';

describe('webhook SSRF guard', () => {
  it.each([
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
    '224.0.0.1', '255.255.255.255', '198.18.0.1', '::1', '::', 'fe80::1', 'fd00::1', 'fc00::1', 'ff02::1',
    '::ffff:127.0.0.1', '::ffff:10.0.0.1', '::ffff:7f00:1', '64:ff9b::a00:1', '2001:db8::1', 'not-an-ip',
  ])('blocks %s', (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '142.250.72.14', '2606:4700:4700::1111', '::ffff:8.8.8.8'])('allows public %s', (ip) => {
    expect(isBlockedAddress(ip)).toBe(false);
  });

  it('accepts only public https URLs in production policy', () => {
    const p = { allowPrivate: false };
    expect(validateWebhookUrl('https://pppmtl.com/api/liveid/webhook', p).hostname).toBe('pppmtl.com');
    for (const bad of [
      'http://pppmtl.com/hook',
      'https://user:pass@pppmtl.com/hook',
      'https://pppmtl.com/hook#x',
      'https://127.0.0.1/hook',
      'https://[::1]/hook',
      'https://169.254.169.254/latest/meta-data',
      'https://10.0.0.5:8443/hook',
      'https://localhost/hook',
      'https://db.internal/hook',
      'https://printer.local/hook',
      'https://intranet/hook',
      'ftp://pppmtl.com/hook',
      'not a url',
    ]) {
      expect(() => validateWebhookUrl(bad, p), bad).toThrow();
    }
  });

  it('allows http and local addresses only with the development switch', () => {
    expect(validateWebhookUrl('http://127.0.0.1:9999/hook', { allowPrivate: true }).port).toBe('9999');
  });

  it('refuses names that resolve to a private address at connect time (DNS rebinding)', async () => {
    const err = await new Promise<NodeJS.ErrnoException | null>((resolve) =>
      safeLookup({ allowPrivate: false })('localhost', { all: true }, (e) => resolve(e)),
    );
    expect(err?.code).toBe('LIVEID_BLOCKED_ADDRESS');
    const ok = await new Promise<NodeJS.ErrnoException | null>((resolve) =>
      safeLookup({ allowPrivate: true })('localhost', {}, (e) => resolve(e)),
    );
    expect(ok).toBeNull();
  });

  it('cannot be opened to private addresses in production', () => {
    expect(() =>
      loadConfig(
        testEnv({
          NODE_ENV: 'production',
          PUBLIC_URL: 'https://liveid.example',
          DEV_OUTBOX: 'false',
          SMS_PROVIDER: 'twilio',
          TWILIO_ACCOUNT_SID: 'AC1',
          TWILIO_AUTH_TOKEN: 't',
          TWILIO_FROM: '+15140000000',
          EMAIL_PROVIDER: 'smtp',
          SMTP_URL: 'smtp://x',
          SPEECH_PROVIDER: 'pocketsphinx',
          LIVEID_SIGNING_KEY: '{}',
          WEBHOOK_ALLOW_PRIVATE: 'true',
        }),
      ),
    ).toThrow(/WEBHOOK_ALLOW_PRIVATE/);
  });
});

describe('webhook signature', () => {
  const secret = 'whsec_test';
  const body = '{"id":"e1","type":"verification.completed"}';

  it('verifies a fresh signature on the raw body', () => {
    const now = 1_765_000_000_000;
    const h = signatureHeader(secret, body, now);
    expect(h).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    expect(verifyWebhookSignature(secret, h, body, { now })).toBe(true);
  });

  it('rejects a changed body, a wrong secret, a replay outside the window and junk headers', () => {
    const now = 1_765_000_000_000;
    const h = signatureHeader(secret, body, now);
    expect(verifyWebhookSignature(secret, h, body.replace('completed', 'failed'), { now })).toBe(false);
    expect(verifyWebhookSignature('whsec_other', h, body, { now })).toBe(false);
    expect(verifyWebhookSignature(secret, h, body, { now: now + 301_000 })).toBe(false);
    expect(verifyWebhookSignature(secret, h, body, { now: now - 301_000 })).toBe(false);
    expect(verifyWebhookSignature(secret, undefined, body, { now })).toBe(false);
    expect(verifyWebhookSignature(secret, 'v1=abc', body, { now })).toBe(false);
    expect(verifyWebhookSignature(secret, `t=${Math.floor(now / 1000)},v1=zz`, body, { now })).toBe(false);
  });

  it('accepts any of several v1 values (secret rotation on the partner side)', () => {
    const now = 1_765_000_000_000;
    const t = Math.floor(now / 1000);
    const header = `t=${t},v1=${'0'.repeat(64)},v1=${computeSignature(secret, t, body)}`;
    expect(verifyWebhookSignature(secret, header, body, { now })).toBe(true);
  });
});

describe('webhook retries and body', () => {
  it('backs off exponentially, capped at 6 hours, with bounded jitter', () => {
    expect(backoffMs(1, () => 0.5)).toBe(30_000);
    expect(backoffMs(2, () => 0.5)).toBe(60_000);
    expect(backoffMs(5, () => 0.5)).toBe(480_000);
    expect(backoffMs(30, () => 0.5)).toBe(6 * 3600_000);
    expect(backoffMs(1, () => 0)).toBe(24_000);
    expect(backoffMs(1, () => 1)).toBe(36_000);
  });

  it('builds the same bytes for every retry', () => {
    const e = { id: 'e1', type: 'verification.completed', payload: { state: 's' }, created_at: new Date('2026-12-08T06:00:00Z') };
    expect(eventBody(e)).toBe(eventBody({ ...e }));
    expect(JSON.parse(eventBody(e))).toEqual({ id: 'e1', type: 'verification.completed', created_at: '2026-12-08T06:00:00.000Z', data: { state: 's' } });
  });
});
