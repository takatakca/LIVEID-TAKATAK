import { parseArgs } from 'node:util';
import { loadConfig } from '../config.js';
import { createPool, migrate } from '../db/pool.js';
import { Sealer } from '../lib/crypto.js';
import { listEvents, redeliver, setWebhook, setWebhookEnabled } from '../webhooks/delivery.js';

/**
 * Partner webhooks (opt-in per site). See docs/WEBHOOKS.md.
 *   npm run webhook -- set --client pppmtl --url https://pppmtl.com/api/liveid/webhook [--rotate-secret]
 *   npm run webhook -- pause  --client pppmtl
 *   npm run webhook -- resume --client pppmtl
 *   npm run webhook -- log    --client pppmtl [--limit 20]
 *   npm run webhook -- redeliver --event <event id>
 * In the production container use `npm run webhook:prod -- …`.
 * The signing secret is printed ONCE (first `set`, or `--rotate-secret`). Put it in the site's secrets.
 */
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    client: { type: 'string' },
    url: { type: 'string' },
    event: { type: 'string' },
    limit: { type: 'string', default: '20' },
    'rotate-secret': { type: 'boolean', default: false },
  },
});
const command = positionals[0];
const usage = () => {
  console.error('Usage: npm run webhook -- <set|pause|resume|log|redeliver> [--client <id>] [--url <https://...>] [--event <id>] [--rotate-secret]');
  process.exit(2);
};
if (!command) usage();

const cfg = loadConfig();
const db = createPool(cfg.databaseUrl, cfg.databaseSsl);
await migrate(db);
try {
  switch (command) {
    case 'set': {
      if (!values.client || !values.url) usage();
      const r = await setWebhook(db, new Sealer(cfg.encryptionKey), { allowPrivate: cfg.webhooks.allowPrivate }, {
        clientId: values.client!,
        url: values.url!,
        rotateSecret: values['rotate-secret'],
      });
      console.log(`webhook enabled for ${values.client}`);
      if (r.secret) {
        console.log(`webhook_secret=${r.secret}`);
        console.log('Shown once. Put it in the website secrets now (LIVEID_WEBHOOK_SECRET).');
      } else {
        console.log('Existing signing secret kept (use --rotate-secret to replace it).');
      }
      break;
    }
    case 'pause':
    case 'resume':
      if (!values.client) usage();
      await setWebhookEnabled(db, values.client!, command === 'resume');
      console.log(`webhook ${command === 'resume' ? 'resumed' : 'paused'} for ${values.client}`);
      break;
    case 'log': {
      if (!values.client) usage();
      const rows = await listEvents(db, values.client!, Number(values.limit) || 20);
      for (const e of rows) {
        console.log(
          [e.created_at.toISOString(), e.id, e.type, e.status, `attempts=${e.attempts}`, `http=${e.last_http_status ?? '-'}`, e.last_error ?? ''].join('  '),
        );
      }
      if (!rows.length) console.log('no events');
      break;
    }
    case 'redeliver':
      if (!values.event) usage();
      await redeliver(db, values.event!);
      console.log(`event ${values.event} queued again`);
      break;
    default:
      usage();
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
} finally {
  await db.end();
}
