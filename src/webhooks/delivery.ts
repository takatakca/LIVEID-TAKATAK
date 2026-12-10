import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import { many, one, type Db } from '../db/pool.js';
import { randomToken, type Sealer } from '../lib/crypto.js';
import { isBlockedAddress, safeLookup, validateWebhookUrl, type UrlPolicy } from './ssrf.js';
import { signatureHeader } from './signature.js';

export interface WebhookSettings {
  allowPrivate: boolean;
  maxAttempts: number;
  timeoutMs: number;
}

export interface EventRow {
  id: string;
  client_id: string;
  type: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'delivered' | 'dead';
  attempts: number;
  next_attempt_at: Date;
  last_attempt_at: Date | null;
  last_http_status: number | null;
  last_error: string | null;
  delivered_at: Date | null;
  created_at: Date;
}

const secretAad = (clientId: string) => `client:${clientId}:webhook`;

/** The exact JSON body sent for an event. Same bytes on every retry; the event id is the idempotency key. */
export function eventBody(e: Pick<EventRow, 'id' | 'type' | 'payload' | 'created_at'>): string {
  return JSON.stringify({ id: e.id, type: e.type, created_at: new Date(e.created_at).toISOString(), data: e.payload });
}

/** Retry delay after `attempts` failures: 30 s, 1 min, 2 min … capped at 6 h, ±20 % jitter. */
export function backoffMs(attempts: number, random = Math.random): number {
  const base = Math.min(30_000 * 2 ** Math.max(0, attempts - 1), 6 * 3600_000);
  return Math.round(base * (0.8 + 0.4 * random()));
}

/** Registers or updates a site's endpoint and turns delivery on. Creates a signing secret only if none exists. */
export async function setWebhook(
  db: Db,
  sealer: Sealer,
  policy: UrlPolicy,
  input: { clientId: string; url: string; rotateSecret?: boolean },
): Promise<{ secret: string | null }> {
  const url = validateWebhookUrl(input.url, policy).toString();
  const c = await one<{ webhook_secret_sealed: string | null }>(db, 'select webhook_secret_sealed from liveid_clients where id = $1', [
    input.clientId,
  ]);
  if (!c) throw new Error(`Unknown client: ${input.clientId}`);
  let secret: string | null = null;
  let sealed = c.webhook_secret_sealed;
  if (!sealed || input.rotateSecret) {
    secret = `whsec_${randomToken(32)}`;
    sealed = sealer.seal(secret, secretAad(input.clientId));
  }
  await db.query('update liveid_clients set webhook_url = $2, webhook_secret_sealed = $3, webhook_enabled = true where id = $1', [
    input.clientId,
    url,
    sealed,
  ]);
  return { secret };
}

/** Pause or resume delivery. While paused no new event is recorded and queued ones wait. */
export async function setWebhookEnabled(db: Db, clientId: string, enabled: boolean): Promise<void> {
  const r = await db.query('update liveid_clients set webhook_enabled = $2 where id = $1 and webhook_url is not null', [clientId, enabled]);
  if (r.rowCount !== 1) throw new Error(`No webhook registered for client: ${clientId}`);
}

/** Puts a delivered or dead event back in the queue with a fresh retry budget. */
export async function redeliver(db: Db, eventId: string): Promise<void> {
  const r = await db.query(
    `update liveid_webhook_events set status = 'pending', attempts = 0, next_attempt_at = now(), locked_until = null, delivered_at = null
      where id = $1`,
    [eventId],
  );
  if (r.rowCount !== 1) throw new Error(`Unknown event: ${eventId}`);
}

export async function listEvents(db: Db, clientId: string, limit = 20): Promise<EventRow[]> {
  return many<EventRow>(
    db,
    `select id, client_id, type, payload, status, attempts, next_attempt_at, last_attempt_at, last_http_status, last_error, delivered_at, created_at
       from liveid_webhook_events where client_id = $1 order by created_at desc limit $2`,
    [clientId, limit],
  );
}

interface Claimed extends EventRow {
  webhook_url: string;
  webhook_secret_sealed: string;
}

/** Locks due events of enabled sites (safe with several app instances: SKIP LOCKED + lease). */
async function claim(db: Db, batch: number): Promise<Claimed[]> {
  return many<Claimed>(
    db,
    `with due as (
       select e.id from liveid_webhook_events e
         join liveid_clients c on c.id = e.client_id
        where e.status = 'pending' and e.next_attempt_at <= now()
          and (e.locked_until is null or e.locked_until < now())
          and c.webhook_enabled and c.webhook_url is not null and c.webhook_secret_sealed is not null and c.disabled_at is null
        order by e.next_attempt_at
        limit $1
        for update of e skip locked)
     update liveid_webhook_events e set locked_until = now() + interval '2 minutes'
       from due, liveid_clients c
      where e.id = due.id and c.id = e.client_id
     returning e.*, c.webhook_url, c.webhook_secret_sealed`,
    [batch],
  );
}

type PostResult = { status: number } | { error: string };

function classify(err: NodeJS.ErrnoException): string {
  if (err.code === 'LIVEID_BLOCKED_ADDRESS') return 'blocked_address';
  if (err.code === 'LIVEID_TIMEOUT') return 'timeout';
  if (err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN') return 'dns_error';
  if (err.code && /^(ERR_TLS|CERT_|UNABLE_TO|DEPTH_ZERO|SELF_SIGNED|ERR_SSL)/.test(err.code)) return 'tls_error';
  return 'connection_error';
}

/** One POST, no redirects followed, response body discarded, hard timeout. */
export function postOnce(url: URL, body: string, headers: Record<string, string>, settings: WebhookSettings): Promise<PostResult> {
  const policy = { allowPrivate: settings.allowPrivate };
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!policy.allowPrivate && isIP(host) && isBlockedAddress(host)) return Promise.resolve({ error: 'blocked_address' });
  const mod = url.protocol === 'https:' ? https : http;
  return new Promise((resolve) => {
    let settled = false;
    const done = (r: PostResult) => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };
    const req = mod.request(
      url,
      {
        method: 'POST',
        headers: { ...headers, 'Content-Length': Buffer.byteLength(body) },
        lookup: safeLookup(policy) as never,
        timeout: settings.timeoutMs,
        agent: false,
      },
      (res) => {
        res.resume();
        res.on('end', () => done({ status: res.statusCode ?? 0 }));
        res.on('error', () => done({ status: res.statusCode ?? 0 }));
      },
    );
    const hard = setTimeout(() => req.destroy(Object.assign(new Error('timeout'), { code: 'LIVEID_TIMEOUT' })), settings.timeoutMs);
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { code: 'LIVEID_TIMEOUT' })));
    req.on('error', (err) => done({ error: classify(err) }));
    req.on('close', () => clearTimeout(hard));
    req.end(body);
  });
}

/**
 * Sends every due event once. Returns how many were tried. Called every few seconds by the server;
 * a 2xx answer marks the event delivered, anything else schedules a retry, and after `maxAttempts`
 * the event is dead (kept in the log, can be redelivered by an operator).
 */
export async function deliverDue(
  db: Db,
  sealer: Sealer,
  settings: WebhookSettings,
  opts: { batch?: number; now?: () => number } = {},
): Promise<number> {
  const events = await claim(db, opts.batch ?? 20);
  await Promise.all(
    events.map(async (e) => {
      const started = Date.now();
      let result: PostResult;
      try {
        const secret = sealer.open(e.webhook_secret_sealed, secretAad(e.client_id));
        const url = validateWebhookUrl(e.webhook_url, { allowPrivate: settings.allowPrivate });
        const body = eventBody(e);
        result = await postOnce(
          url,
          body,
          {
            'Content-Type': 'application/json',
            'User-Agent': 'TAKATAK-LIVEID-Webhook/1',
            'LiveID-Event-Id': e.id,
            'LiveID-Event-Type': e.type,
            'LiveID-Signature': signatureHeader(secret, body, opts.now?.() ?? Date.now()),
          },
          settings,
        );
      } catch {
        result = { error: 'invalid_configuration' };
      }
      const ms = Date.now() - started;
      const status = 'status' in result ? result.status : null;
      const error = 'error' in result ? result.error : status !== null && (status < 200 || status > 299) ? `http_${status}` : null;
      await db.query('insert into liveid_webhook_attempts (event_id, http_status, error, duration_ms) values ($1, $2, $3, $4)', [
        e.id,
        status,
        error,
        ms,
      ]);
      const attempts = e.attempts + 1;
      if (!error) {
        await db.query(
          `update liveid_webhook_events set status = 'delivered', attempts = $2, delivered_at = now(), last_attempt_at = now(),
             last_http_status = $3, last_error = null, locked_until = null where id = $1`,
          [e.id, attempts, status],
        );
      } else if (attempts >= settings.maxAttempts) {
        await db.query(
          `update liveid_webhook_events set status = 'dead', attempts = $2, last_attempt_at = now(), last_http_status = $3,
             last_error = $4, locked_until = null where id = $1`,
          [e.id, attempts, status, error],
        );
      } else {
        await db.query(
          `update liveid_webhook_events set attempts = $2, last_attempt_at = now(), last_http_status = $3, last_error = $4,
             next_attempt_at = now() + make_interval(secs => $5), locked_until = null where id = $1`,
          [e.id, attempts, status, error, backoffMs(attempts) / 1000],
        );
      }
    }),
  );
  return events.length;
}
