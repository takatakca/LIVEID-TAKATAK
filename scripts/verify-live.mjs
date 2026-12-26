#!/usr/bin/env node
// TAKATAK LIVE ID — read-only LIVE certification.
//
//   npm run verify:live -- https://liveid.takatak.ca --expect-commit <sha40>
//   node scripts/verify-live.mjs <base-url> --expect-commit <sha40> [--expect-issuer <url>] [--allow-http] [--json]
//
// Only GET requests. No code is sent, no SMS, no email, nothing is written.
// Exit code 0 = every check passed, 1 = at least one failed, 2 = bad usage.
// Works with plain Node 22 (no dependency), so it also runs inside the production image.

import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'expect-commit': { type: 'string' },
    'expect-issuer': { type: 'string' },
    'allow-http': { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    timeout: { type: 'string', default: '15000' },
  },
});

const base = positionals[0]?.replace(/\/+$/, '');
const expected = values['expect-commit'];
if (!expected || !/^[a-f0-9]{40}$/.test(expected) || !base || !/^https?:\/\//.test(base)) {
  console.error('Usage: node scripts/verify-live.mjs <https://liveid.takatak.ca> --expect-commit <sha40> [--expect-issuer <url>] [--allow-http] [--json]');
  process.exit(2);
}
const issuer = (values['expect-issuer'] ?? base).replace(/\/+$/, '');
const timeoutMs = Number(values.timeout) || 15000;
const results = [];

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
}

async function get(path, init = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(base + path, { redirect: 'manual', signal: ctrl.signal, ...init });
  } finally {
    clearTimeout(t);
  }
}

async function check(name, fn) {
  try {
    const r = await fn();
    record(name, r === true || r?.ok === true, typeof r === 'object' ? r.detail ?? '' : '');
  } catch (err) {
    record(name, false, err?.name === 'AbortError' ? `timeout after ${timeoutMs} ms` : String(err?.cause?.code ?? err?.message ?? err));
  }
}

// 1. Transport
await check('HTTPS issuer', async () => {
  if (issuer.startsWith('https://')) return { ok: true, detail: issuer };
  return { ok: values['allow-http'], detail: `${issuer} is not https${values['allow-http'] ? ' (allowed by --allow-http)' : ''}` };
});

// 2. Process + database
let healthHeaders;
await check('GET /healthz → 200 (process + PostgreSQL + exact build SHA)', async () => {
  const r = await get('/healthz', { cache: 'no-store' });
  healthHeaders = r.headers;
  const body = await r.json().catch(() => ({}));
  return {
    ok: r.status === 200 && body?.ok === true && body.service === 'liveid-takatak' && body.commit === expected,
    detail: `HTTP ${r.status} expected=${expected} served=${JSON.stringify(body)}`,
  };
});

// 3. OpenID discovery
let discovery;
await check('OpenID discovery', async () => {
  const r = await get('/.well-known/openid-configuration');
  discovery = await r.json();
  const problems = [];
  if (r.status !== 200) problems.push(`HTTP ${r.status}`);
  if (discovery.issuer !== issuer) problems.push(`issuer ${discovery.issuer} ≠ ${issuer}`);
  for (const k of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) {
    if (typeof discovery[k] !== 'string' || !discovery[k].startsWith(issuer + '/')) problems.push(`${k} not under issuer`);
  }
  if (!discovery.id_token_signing_alg_values_supported?.includes('EdDSA')) problems.push('EdDSA missing');
  if (JSON.stringify(discovery.code_challenge_methods_supported) !== '["S256"]') problems.push('PKCE must be S256 only');
  return { ok: problems.length === 0, detail: problems.join('; ') || discovery.issuer };
});

// 4. Public signing key — and no private part leaked
await check('JWKS: Ed25519 public key only', async () => {
  const r = await get('/.well-known/jwks.json');
  const { keys } = await r.json();
  const problems = [];
  if (r.status !== 200) problems.push(`HTTP ${r.status}`);
  if (!Array.isArray(keys) || keys.length === 0) problems.push('no key');
  for (const k of keys ?? []) {
    if (k.kty !== 'OKP' || k.crv !== 'Ed25519') problems.push(`unexpected key type ${k.kty}/${k.crv}`);
    if ('d' in k) problems.push('PRIVATE KEY MATERIAL PUBLISHED');
    if (!k.kid) problems.push('key without kid');
  }
  return { ok: problems.length === 0, detail: problems.join('; ') || `${keys.length} key(s), kid ${keys.map((k) => k.kid).join(',')}` };
});

// 5. Security headers
await check('Security headers', async () => {
  const h = healthHeaders ?? (await get('/healthz')).headers;
  const problems = [];
  if (h.get('x-content-type-options') !== 'nosniff') problems.push('X-Content-Type-Options');
  if (h.get('x-frame-options') !== 'DENY') problems.push('X-Frame-Options');
  if (!h.get('content-security-policy')) problems.push('Content-Security-Policy');
  if (h.get('referrer-policy') !== 'no-referrer') problems.push('Referrer-Policy');
  if (issuer.startsWith('https://') && !/max-age=\d{7,}/.test(h.get('strict-transport-security') ?? '')) problems.push('Strict-Transport-Security');
  return { ok: problems.length === 0, detail: problems.length ? `missing/wrong: ${problems.join(', ')}` : 'ok' };
});

// 6. Development mailbox must be closed
await check('GET /dev/outbox → 404 (dev mailbox closed)', async () => {
  const r = await get('/dev/outbox');
  return { ok: r.status === 404, detail: `HTTP ${r.status}` };
});

// 7. Unknown site is refused (and the page renders)
await check('GET /authorize with an unknown client → 400', async () => {
  const r = await get('/authorize?client_id=liveid-verify-unknown&response_type=code');
  return { ok: r.status === 400, detail: `HTTP ${r.status}` };
});

// 8. Pop-up helper served
await check('GET /assets/liveid.js → 200 JavaScript', async () => {
  const r = await get('/assets/liveid.js');
  const ct = r.headers.get('content-type') ?? '';
  return { ok: r.status === 200 && ct.includes('javascript'), detail: `HTTP ${r.status} ${ct}` };
});

const failed = results.filter((r) => !r.ok);
if (values.json) {
  console.log(JSON.stringify({ base, issuer, checkedAt: new Date().toISOString(), pass: failed.length === 0, results }, null, 2));
} else {
  console.log(`TAKATAK LIVE ID — verify ${base} (issuer ${issuer}) — ${new Date().toISOString()}`);
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  — ${r.detail}` : ''}`);
  console.log(failed.length ? `\n${failed.length} check(s) FAILED` : `\nALL ${results.length} CHECKS PASSED`);
}
process.exit(failed.length ? 1 : 0);
