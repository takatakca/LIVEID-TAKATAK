# LIVE ID — competitor gap review (2026-12-06)

Status: source review only; no external service, paid provider, or user data connected.
Competitor reviewed: Persona (official Help Center).

## What Persona documents

Persona's public individual-verification overview documents:
- Configurable verification flows, tailored by geography, use case, and risk segment.
- Government ID, selfie/liveness and face matching, phone/email checks, OCR/document parsing.
- Database and watchlist checks, including PEP/watchlist use cases.
- Workflows that auto-approve low-risk cases and escalate exceptions.
- Cases for manual review with metadata, submitted documents and decision history.
- Integrations for enrichment and fraud signals.

Persona's platform overview additionally documents:
- Reusable identity with user consent (Connect / Verify with Persona).
- Workflow and case management, fraud Graph, lists, risk scoring.
- API, webhooks, event records and data explorer.

Sources:
- https://help.withpersona.com/articles/2zTxJpHEHx8vc0WSf9H5DA/
- https://help.withpersona.com/platform/

## Current LIVE ID capabilities verified in source

Already present:
- Email and mobile OTP.
- Server-side liveness challenge (random spoken digits + head movements).
- Front-of-ID OCR, expiry check and face comparison.
- Risk signals and a score included in the signed result.
- PostgreSQL audit events.
- OIDC authorization-code flow, PKCE S256, EdDSA ID token, JWKS.
- Pairwise subject identifiers that intentionally prevent cross-site correlation.
- Privacy-by-design: no raw image/audio storage; short-lived face template is sealed and purged.

Not present in the inspected source:
- Operator-facing case review console / workflow editor.
- Partner-configurable decision policies and step-up rules.
- Signed outbound webhooks with delivery retries and an operator delivery log.
- User-held reusable verification credential.
- Licensed database/watchlist/PEP screening, fraud graph, or external enrichment.

## Recommended additions — order and guardrails

### P1 — Partner event delivery (best first add-on)
Add a PostgreSQL transactional outbox and signed webhook delivery for events such as `verification.completed`, `verification.failed`, and `verification.expired`.
Requirements: per-client HTTPS endpoint registration; HMAC signature with a dedicated per-client secret; timestamp + replay window; stable event ID; idempotency guidance; bounded exponential retries; dead-letter state; delivery attempts and redacted response metadata; disable/pause control; SSRF protections (block private, loopback, link-local, metadata IP ranges and re-check DNS at connect time); never include raw biometrics, OTPs, client secrets, or full ID images. Delivery is opt-in per client and never sends email/SMS.
Reason: adds Persona-like event/webhook integration without a paid provider or a new data broker.

### P1 — Configurable, explainable decision policy
Make client policy explicit and versioned: required scopes, risk thresholds, allowed countries, expiry/retention policy and escalation outcome. A policy may require a stronger verification level, but it must be disclosed before collection and explicitly accepted; never silently add biometric scopes after consent. Keep the existing hard automation blocks and pairwise subject behavior.

### P2 — Privacy-minimized review cases
Add an authenticated operator console only after an owner-controlled admin identity/role model exists. Review metadata, reason codes, timestamps and redacted model reports; do not retain or expose raw video, audio, ID photos, OTPs or decrypted contact data. Require two-person approval for overrides and append-only audit events for every reviewer action.

### Defer / do not copy blindly
- Watchlists, PEP/AML, credit-bureau or government-database checks: require a lawful purpose, jurisdiction-specific assessment, licensed authoritative data source, contracts, retention controls and likely paid service. Do not scrape or invent a watchlist.
- Reusable identity across partner sites: do not introduce a shared stable subject or cross-merchant tracking. If ever implemented, use a user-held, purpose-limited, expiring credential with explicit per-recipient consent; preserve pairwise identifiers by default.
- Fraud Graph: do not centralize identities or link users across merchants merely to imitate a competitor.

## Decision

The first useful add-on is a privacy-preserving signed webhook outbox. It is a design recommendation, **not implemented or deployed in this review**. No untested production code was added: the current session cannot access the Coolify runtime or execute the repository's full local test suite. Build it as a separate reviewed PR with CI, SSRF tests, retry/idempotency tests, and a no-PII payload contract before enabling it for any partner.

Signed: **Taktak — 2026-12-06**.

## Update — 2026-12-08 (Taktak)

P1 « partner event delivery » is **implemented** (PR « webhooks signés ») with the guardrails above: transactional outbox by PostgreSQL trigger, per-site https endpoint, sealed per-site HMAC secret, `t=` timestamp + 5-minute window, stable event id, bounded exponential retries, dead state + redelivery, attempt log without response bodies, pause/resume, SSRF checks at registration and at connect time, no-PII payload contract, retention purge. Tests: `test/unit/webhooks.test.ts`, `test/integration/webhooks.test.ts`. Contract: [WEBHOOKS.md](WEBHOOKS.md). Not enabled for any site until an operator runs `webhook:prod set`.

Still not implemented (unchanged decision): configurable decision policy (P1b), operator review console (P2, needs an admin identity model first), watchlists/PEP, cross-site identity.
