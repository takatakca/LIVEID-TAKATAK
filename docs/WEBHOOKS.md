# LIVE ID partner webhooks

Optional, per site. When a verification ends, LIVE ID POSTs one signed JSON event to the site's server.
The redirect/pop-up flow (see [INTEGRATION.md](INTEGRATION.md)) stays the way a site gets the verified result;
the webhook is the server-to-server record that also covers people who closed the window, refused or timed out.

No email or SMS is ever sent by this feature. No paid service is involved.

## Events

| `type` | When |
| --- | --- |
| `verification.completed` | every requested step passed; the browser is being sent back with a code |
| `verification.failed` | a hard stop: automation, too many failed live or ID attempts, expired ID |
| `verification.denied` | the person refused the terms or left with "Cancel" |
| `verification.expired` | the session timed out (30 min by default) |

Exactly one event per session. It is written by PostgreSQL in the same transaction as the session's final status,
so it cannot be lost or duplicated by the application.

## Body

```json
{
  "id": "3f0e3d1c-…",
  "type": "verification.completed",
  "created_at": "2026-12-08T06:12:44.120Z",
  "data": {
    "session_id": "a7b2…",
    "client_id": "pppmtl",
    "state": "the state your site sent to /authorize",
    "status": "completed",
    "scopes": ["openid", "email", "phone", "liveness", "id_document"],
    "checks": { "email": true, "phone": true, "liveness": true, "id_document": true },
    "risk_score": 0.08,
    "occurred_at": "2026-12-08T06:12:44.118Z"
  }
}
```

Match an event to your login attempt with `state`. **Never** in a webhook: phone number, email address, codes, images,
audio, face data, ID text, names, dates of birth, or any secret. The person's verified claims come only from the ID token
your server obtains with the code.

## Headers

| Header | Value |
| --- | --- |
| `LiveID-Event-Id` | same as `id`; the **idempotency key** — store it and ignore repeats |
| `LiveID-Event-Type` | same as `type` |
| `LiveID-Signature` | `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>" with your webhook secret>` |
| `User-Agent` | `TAKATAK-LIVEID-Webhook/1` |

## Verify every request (Node)

Use the **raw** body, before any JSON parsing. Reject anything older than 5 minutes.

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyLiveIdWebhook(secret, header, rawBody, toleranceSeconds = 300) {
  const parts = Object.fromEntries((header ?? '').split(',').map((p) => p.split('=')));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || Math.abs(Date.now() / 1000 - t) > toleranceSeconds) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  const got = Buffer.from(parts.v1 ?? '', 'hex');
  return got.length === expected.length && timingSafeEqual(got, expected);
}
```

Answer `2xx` quickly (do the work after answering). Any other answer, a redirect, a timeout (10 s) or a network error
is retried: 30 s, 1 min, 2 min, 4 min … up to 6 h between tries, 12 tries in total (≈ 1.5 days). Then the event is
marked dead and an operator can send it again.

## Operating it (LIVE ID server, Coolify terminal)

```bash
npm run webhook:prod -- set --client pppmtl --url https://pppmtl.com/api/liveid/webhook
npm run webhook:prod -- log --client pppmtl            # date, event id, type, status, attempts, last HTTP status, error class
npm run webhook:prod -- pause --client pppmtl          # no new events, queued ones wait
npm run webhook:prod -- resume --client pppmtl
npm run webhook:prod -- redeliver --event <event id>   # after the site is fixed
npm run webhook:prod -- set --client pppmtl --url … --rotate-secret   # new secret (shown once); the old one stops working
```

The first `set` prints the signing secret **once** — put it straight in the site's own secrets (`LIVEID_WEBHOOK_SECRET`).
A later `set` keeps the secret unless `--rotate-secret` is given.

## Protections on our side

- **https only**, no user/password in the URL, no fragment.
- **No internal targets**: loopback, private networks, link-local / cloud metadata (169.254.169.254), carrier NAT,
  multicast, reserved and documentation ranges, IPv6 equivalents and IPv4-mapped forms are refused — at registration
  **and again at every connection** (DNS is re-resolved and checked, so a name re-pointed inside cannot be used).
- Redirects are not followed. Response bodies are never read or stored; the log keeps status code, error class and time.
- The webhook secret is stored AES-256-GCM sealed, bound to its site.
- Events and the delivery log are deleted with the session retention (`RETENTION_DAYS`).
- `WEBHOOK_ALLOW_PRIVATE=true` (http and local addresses, for development and tests) is refused in production.
