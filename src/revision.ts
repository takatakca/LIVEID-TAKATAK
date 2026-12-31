import { existsSync, readFileSync } from 'node:fs';

// Written alongside the compiled server during image construction, never from runtime env.
const revision = new URL('./revision', import.meta.url);
const sha = existsSync(revision) ? readFileSync(revision, 'utf8') : '';
export const buildCommit = /^[a-f0-9]{40}$/.test(sha) ? sha : null;
