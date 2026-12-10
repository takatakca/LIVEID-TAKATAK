import { randomBytes } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import type { Deps } from '../../src/deps.js';
import { purge } from '../../src/flow/purge.js';
import { sha256Base64Url } from '../../src/lib/crypto.js';
import { createClient } from '../../src/oauth/clients.js';
import { deliverDue, listEvents, redeliver, setWebhook, setWebhookEnabled } from '../../src/webhooks/delivery.js';
import { verifyWebhookSignature } from '../../src/webhooks/signature.js';
import { resetDb, testDeps } from '../helpers/env.js';

const REDIRECT = 'https://pppmtl.example/auth/liveid/callback';

interface Received {
  headers: http.IncomingHttpHeaders;
  body: string;
}

let app: FastifyInstance;
let deps: Deps;
let server: http.Server;
let hookUrl: string;
let received: Received[] = [];
let answer = 200;
let hookSecret: string;
const settings = { allowPrivate: true, maxAttempts: 3, timeoutMs: 2000 };

beforeAll(async () => {
  await resetDb();
  deps = (await testDeps({ WEBHOOK_ALLOW_PRIVATE: 'true' })).deps;
  app = await buildApp(deps);
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      received.push({ headers: req.headers, body });
      res.statusCode = answer;
      res.end(answer === 200 ? 'ok' : 'secret internal error detail that must not be stored');
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  hookUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/liveid/webhook`;
  await createClient(deps.db, deps.cfg.secret, { id: 'pppmtl', name: 'PPP Pizzeria', redirectUris: [REDIRECT] });
  await createClient(deps.db, deps.cfg.secret, { id: 'nohook', name: 'No webhook', redirectUris: [REDIRECT] });
  const r = await setWebhook(deps.db, deps.sealer, { allowPrivate: true }, { clientId: 'pppmtl', url: hookUrl });
  hookSecret = r.secret!;
});

afterAll(async () => {
  await app?.close();
  await new Promise((r) => server?.close(r));
  await deps?.db.end();
});

beforeEach(async () => {
  received = [];
  answer = 200;
  await deps.db.query('delete from liveid_webhook_events');
  await deps.db.query('delete from liveid_rate_limits');
});

/** An email-only verification, driven like a browser. */
async function verifyByEmail(clientId: string, finish: 'complete' | 'refuse' | 'leave') {
  const verifier = randomBytes(32).toString('base64url');
  const state = randomBytes(8).toString('hex');
  const email = `wh-${randomBytes(4).toString('hex')}@takatak.ca`;
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT,
    scope: 'openid email',
    state,
    code_challenge: sha256Base64Url(verifier),
    code_challenge_method: 'S256',
  });
  const ip = '203.0.113.' + Math.floor(Math.random() * 200 + 20);
  const res = await app.inject({ method: 'GET', url: `/authorize?${q}`, remoteAddress: ip });
  const sid = res.cookies.find((c) => c.name === 'liveid_sid')!;
  const cookie = `liveid_sid=${sid.value}`;
  const st = (await app.inject({ method: 'GET', url: '/api/flow/state', headers: { cookie }, remoteAddress: ip })).json();
  const post = (url: string, body: unknown) =>
    app.inject({
      method: 'POST',
      url,
      headers: { cookie, 'x-liveid-csrf': st.csrf, 'content-type': 'application/json' },
      payload: JSON.stringify(body),
      remoteAddress: ip,
    });
  const signals = { webdriver: false, languages: ['fr-CA'], touch: false, pointerEvents: 6, keyEvents: 20, msOnPage: 9000 };
  expect((await post('/api/flow/email/start', { email, signals })).statusCode).toBe(200);
  expect((await post('/api/flow/email/verify', { code: deps.outbox.latestCode(email) })).statusCode).toBe(200);
  if (finish === 'refuse') {
    expect((await post('/api/flow/consent', { accept: false })).statusCode).toBe(200);
  } else if (finish === 'complete') {
    expect((await post('/api/flow/consent', { accept: true, signals })).statusCode).toBe(200);
    expect((await post('/api/flow/finish', {})).statusCode).toBe(200);
  }
  return { state, email };
}

describe('partner webhooks', () => {
  it('sends one signed, PII-free event when a verification completes', async () => {
    const { state, email } = await verifyByEmail('pppmtl', 'complete');
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(1);
    expect(received).toHaveLength(1);
    const [hit] = received;
    expect(verifyWebhookSignature(hookSecret, hit!.headers['liveid-signature'] as string, hit!.body)).toBe(true);
    const body = JSON.parse(hit!.body);
    expect(hit!.headers['liveid-event-id']).toBe(body.id);
    expect(hit!.headers['liveid-event-type']).toBe('verification.completed');
    expect(body.type).toBe('verification.completed');
    expect(body.data).toMatchObject({ client_id: 'pppmtl', state, status: 'completed', checks: { email: true, phone: false, liveness: false, id_document: false } });
    // No personal data: the email, the code, the secrets never leave.
    expect(hit!.body).not.toContain(email);
    expect(hit!.body).not.toMatch(/sealed|hash|secret|code_challenge|@/i);
    const [ev] = await listEvents(deps.db, 'pppmtl');
    expect(ev).toMatchObject({ status: 'delivered', attempts: 1, last_http_status: 200, last_error: null });
    // Delivered events are not sent again.
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(0);
    expect(received).toHaveLength(1);
  });

  it('records refusals and expiries (including the bulk expiry in purge), and nothing for sites without a webhook', async () => {
    await verifyByEmail('pppmtl', 'refuse');
    await verifyByEmail('nohook', 'complete');
    await verifyByEmail('pppmtl', 'leave');
    await deps.db.query(`update liveid_sessions set expires_at = now() - interval '1 minute' where status = 'pending'`);
    await purge(deps.db, deps.cfg.retentionDays);
    const types = (await listEvents(deps.db, 'pppmtl')).map((e) => e.type).sort();
    expect(types).toEqual(['verification.denied', 'verification.expired']);
    expect(await listEvents(deps.db, 'nohook')).toEqual([]);
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(2);
    expect(received.map((r) => JSON.parse(r.body).type).sort()).toEqual(types);
  });

  it('retries with the same event id and body, then marks the event dead and keeps no response body', async () => {
    await verifyByEmail('pppmtl', 'complete');
    answer = 500;
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(1);
    let [ev] = await listEvents(deps.db, 'pppmtl');
    expect(ev).toMatchObject({ status: 'pending', attempts: 1, last_http_status: 500, last_error: 'http_500' });
    expect(ev!.next_attempt_at.getTime()).toBeGreaterThan(Date.now() + 20_000);
    // Not due yet: nothing is sent.
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(0);
    for (let i = 0; i < 2; i++) {
      await deps.db.query(`update liveid_webhook_events set next_attempt_at = now()`);
      expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(1);
    }
    [ev] = await listEvents(deps.db, 'pppmtl');
    expect(ev).toMatchObject({ status: 'dead', attempts: 3 });
    expect(new Set(received.map((r) => r.body)).size).toBe(1);
    expect(new Set(received.map((r) => r.headers['liveid-event-id'])).size).toBe(1);
    const attempts = await deps.db.query('select * from liveid_webhook_attempts where event_id = $1', [ev!.id]);
    expect(attempts.rows).toHaveLength(3);
    expect(JSON.stringify(attempts.rows)).not.toContain('internal error detail');
    // An operator can send it again once the site is fixed.
    answer = 200;
    await redeliver(deps.db, ev!.id);
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(1);
    [ev] = await listEvents(deps.db, 'pppmtl');
    expect(ev).toMatchObject({ status: 'delivered', attempts: 1 });
  });

  it('pauses: no new events while paused, queued events wait, then flow again on resume', async () => {
    await verifyByEmail('pppmtl', 'complete');
    await setWebhookEnabled(deps.db, 'pppmtl', false);
    await verifyByEmail('pppmtl', 'complete');
    expect(await listEvents(deps.db, 'pppmtl')).toHaveLength(1);
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(0);
    await setWebhookEnabled(deps.db, 'pppmtl', true);
    expect(await deliverDue(deps.db, deps.sealer, settings)).toBe(1);
  });

  it('never reaches a private address without the development switch, even if the URL was stored', async () => {
    await verifyByEmail('pppmtl', 'complete');
    expect(await deliverDue(deps.db, deps.sealer, { ...settings, allowPrivate: false })).toBe(1);
    expect(received).toHaveLength(0);
    const [ev] = await listEvents(deps.db, 'pppmtl');
    expect(ev!.last_error).toBe('invalid_configuration');
    await expect(setWebhook(deps.db, deps.sealer, { allowPrivate: false }, { clientId: 'pppmtl', url: hookUrl })).rejects.toThrow();
  });

  it('refuses a name that resolves to a private address at connect time', async () => {
    await deps.db.query(`update liveid_clients set webhook_url = 'https://localhost.liveid-test.example/hook' where id = 'pppmtl'`);
    try {
      await verifyByEmail('pppmtl', 'complete');
      // The name has a public form but cannot be resolved here, or resolves privately: either way no request is made.
      await deliverDue(deps.db, deps.sealer, { ...settings, allowPrivate: false });
      const [ev] = await listEvents(deps.db, 'pppmtl');
      expect(['dns_error', 'blocked_address']).toContain(ev!.last_error);
      expect(received).toHaveLength(0);
    } finally {
      await deps.db.query(`update liveid_clients set webhook_url = $1 where id = 'pppmtl'`, [hookUrl]);
    }
  });

  it('keeps the signing secret unless a rotation is asked for', async () => {
    const again = await setWebhook(deps.db, deps.sealer, { allowPrivate: true }, { clientId: 'pppmtl', url: hookUrl });
    expect(again.secret).toBeNull();
    await verifyByEmail('pppmtl', 'complete');
    await deliverDue(deps.db, deps.sealer, settings);
    expect(verifyWebhookSignature(hookSecret, received[0]!.headers['liveid-signature'] as string, received[0]!.body)).toBe(true);
  });

  it('deletes events with the session retention', async () => {
    await verifyByEmail('pppmtl', 'complete');
    await deps.db.query(`update liveid_webhook_events set created_at = now() - interval '400 days'`);
    await purge(deps.db, deps.cfg.retentionDays);
    expect(await listEvents(deps.db, 'pppmtl')).toEqual([]);
  });
});
