import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const sha = 'a'.repeat(40);

test('certification uses an independent, full build SHA', async (t) => {
  let commit;
  const server = createServer((req, res) => {
    assert.equal(req.method, 'GET');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Referrer-Policy', 'no-referrer');
    const issuer = 'http://127.0.0.1:' + server.address().port;
    const routes = {
      '/healthz': { ok: true, service: 'liveid-takatak', commit },
      '/.well-known/openid-configuration': {
        issuer, authorization_endpoint: issuer + '/authorize', token_endpoint: issuer + '/token',
        jwks_uri: issuer + '/.well-known/jwks.json', id_token_signing_alg_values_supported: ['EdDSA'],
        code_challenge_methods_supported: ['S256'],
      },
      '/.well-known/jwks.json': { keys: [{ kid: 'fixture', kty: 'OKP', crv: 'Ed25519' }] },
    };
    if (req.url === '/assets/liveid.js') res.setHeader('Content-Type', 'application/javascript');
    else if (!routes[req.url]) res.statusCode = req.url.startsWith('/authorize?') ? 400 : 404;
    res.end(JSON.stringify(routes[req.url]));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  for (const [name, served, expected, code] of [
    ['match', sha, sha, 0], ['different', 'b'.repeat(40), sha, 1],
    ['missing', undefined, sha, 1], ['null', null, sha, 1], ['short', 'aaaaaaa', sha, 1],
    ['no expectation', sha, undefined, 2], ['invalid expectation', sha, 'aaaaaaa', 2],
  ]) {
    await t.test(name, async () => {
      commit = served;
      const child = spawn(process.execPath, ['scripts/verify-live.mjs',
        'http://127.0.0.1:' + server.address().port, '--allow-http', '--json',
        ...(expected ? ['--expect-commit', expected] : [])]);
      let output = '';
      child.stdout.on('data', chunk => { output += chunk; });
      assert.equal((await once(child, 'close'))[0], code, output);
      if (code !== 2) {
        const report = JSON.parse(output);
        assert.equal(report.pass, code === 0);
        assert.equal(report.results.filter(r => !r.ok && !r.name.includes('/healthz')).length, 0);
      }
    });
  }
});

test('image revision survives runtime environment overrides', async (t) => {
  const { mkdtempSync, readFileSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const dir = mkdtempSync(join(tmpdir(), 'liveid-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // The revision module uses only JavaScript syntax, including on Node 22.
  const file = join(dir, 'revision.mjs');
  writeFileSync(file, readFileSync('src/revision.ts'));
  const read = async id => (await import(pathToFileURL(file).href + '?' + id)).buildCommit;
  assert.equal(await read(1), null);
  writeFileSync(join(dir, 'revision'), 'short');
  assert.equal(await read(2), null);
  writeFileSync(join(dir, 'revision'), sha);
  const before = process.env.SOURCE_COMMIT;
  try {
    process.env.SOURCE_COMMIT = 'b'.repeat(40);
    assert.equal(await read(3), sha);
  } finally {
    if (before === undefined) delete process.env.SOURCE_COMMIT;
    else process.env.SOURCE_COMMIT = before;
  }
});
