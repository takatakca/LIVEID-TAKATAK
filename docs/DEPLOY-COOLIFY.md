# Deploy TAKATAK LIVE ID on Coolify — and certify it LIVE

PostgreSQL on Coolify only. No MongoDB, no WordPress, no paid service needed. No secret in this file.

## 0. First look at what already exists

If Coolify already has a LIVE ID app and its database: **keep them**. Do not create a new stack, do not regenerate keys.
Changing `LIVEID_SECRET`, `LIVEID_ENCRYPTION_KEY` or `LIVEID_SIGNING_KEY` on a running service makes stored phone/email
data unreadable and invalidates every registered site's secret and every token. Go to step 3 (redeploy) instead.

## 1. New install: the stack

Coolify → **New resource** → **Docker Compose** → repository `takatakca/LIVEID-TAKATAK`, branch `main`,
compose file `docker-compose.coolify.yml`.

It runs two services:

| Service | What | Public? |
| --- | --- | --- |
| `liveid` | the app (port 8080), built from `Dockerfile` | yes — domain `https://liveid.takatak.ca` |
| `postgres` | PostgreSQL 16, volume `liveid-postgres` | **no** — only `liveid` reaches it |

Migrations run by themselves when the app starts (one at a time, under a lock). They only create; nothing is dropped.

## 2. Secrets (Coolify → the resource → Environment variables, all marked secret)

Generate the three LIVE ID keys **once**, on a trusted machine or in the app's terminal after a first build:

```bash
npm run keys:generate          # from a clone (dev tools installed)
npm run keys:generate:prod     # inside the production container
```

| Variable | Value |
| --- | --- |
| `POSTGRES_PASSWORD` | long random password (Coolify can generate it) |
| `LIVEID_SECRET`, `LIVEID_ENCRYPTION_KEY`, `LIVEID_SIGNING_KEY` | from `keys:generate` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | the existing Twilio account |
| `TWILIO_FROM` **or** `TWILIO_MESSAGING_SERVICE_SID` | sender |
| `SMTP_URL` | `smtps://user:password@host:465` (SMTP only) |
| `EMAIL_FROM` | `TAKATAK LIVE ID <no-reply@takatak.ca>` (default) |
| `PUBLIC_URL` | `https://liveid.takatak.ca` (default) |

`NODE_ENV=production`, `TRUST_PROXY=true`, `SMS_PROVIDER=twilio`, `EMAIL_PROVIDER=smtp` are fixed by the compose file.
The app refuses to start in production with a missing key, a test provider, or a non-https `PUBLIC_URL`.

## 3. Deploy

Build from a clean checkout. Supply the exact lowercase Git SHA (40 hex digits) as
`SOURCE_COMMIT` to Compose at build time (locally: `export SOURCE_COMMIT="$(git rev-parse HEAD)"`)
or pass Docker `--build-arg SOURCE_COMMIT=...`. The image stores this value in dist/revision.
Without it, health remains available with commit null and certification fails.
This is build metadata, not a cryptographic attestation.

Coolify → **Deploy** (or **Redeploy** on the existing app, source `main`). Wait until the `liveid` container is *healthy*
(its health check calls `/healthz`, which also queries PostgreSQL).

## 4. Certify LIVE (read-only — no SMS, no email, nothing written)

From any machine that can reach the domain, or from the app's terminal in Coolify:

```bash
# Set EXPECTED_SHA independently from the current trusted main ref, never from /healthz.
npm run verify:live -- https://liveid.takatak.ca --expect-commit "$EXPECTED_SHA"          # from a clone
node scripts/verify-live.mjs https://liveid.takatak.ca --expect-commit "$EXPECTED_SHA"    # inside the container
```

It checks: https issuer; `/healthz` = process + PostgreSQL; OpenID discovery (issuer, endpoints, EdDSA, PKCE S256 only);
JWKS holds an Ed25519 **public** key only (fails if private material leaks); security headers (HSTS, CSP, X-Frame-Options,
nosniff, Referrer-Policy); `/dev/outbox` closed (404); unknown site refused (400); pop-up helper served.
`ALL 8 CHECKS PASSED` = the service is LIVE. Add `--json` to keep a dated proof.

CI runs this same script against this same stack on every push (job `coolify-stack`).

## 5. Register the sites (in the app's terminal)

```bash
npm run client:create:prod -- --id takatak-web --name "GROUPE TAKATAK" --redirect https://takatak.ca/auth/liveid/callback
npm run client:create:prod -- --id pppmtl --name "PPP Pizzeria" --redirect https://pppmtl.com/auth/liveid/callback
```

The secret is printed **once**: put it straight into that site's own Coolify secrets (`LIVEID_CLIENT_SECRET`).
Never in a file, a note, a chat or this repository. Then follow [INTEGRATION.md](INTEGRATION.md).

Optional, per site: signed server-to-server events — `npm run webhook:prod -- set --client pppmtl --url https://pppmtl.com/api/liveid/webhook` (see [WEBHOOKS.md](WEBHOOKS.md)). Same rule for the printed `webhook_secret`.

## 6. Before opening to the public (human gates)

1. First real verification by Matt himself (it sends one SMS and one email to his own phone and inbox — his yes first).
2. 20–30 real verifications with consent (phones, lights, ages) to tune the thresholds — see [SECURITY.md](SECURITY.md).
3. Legal review of the consent text and retention; Commission d'accès à l'information (biometrics) check.

## Known build-time advisory

`npm audit` reports `tar`, `adm-zip`, `rimraf`, `glob`, `minimatch` advisories. They all come from the **install script**
of `@tensorflow/tfjs-node` 4.22.0 (it downloads and unpacks libtensorflow from Google storage during `npm ci`), not from
code the server runs. The only automatic "fix" is a downgrade to tfjs-node 0.1.11, which would remove face analysis.
The image is built in CI and in Coolify from the pinned lock file; re-check when tfjs-node publishes a release.
