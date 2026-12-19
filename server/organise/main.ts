import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createApp } from './app';
import { tokenVerifier } from './auth';
import { openDb } from './db';

/** `pnpm organise:server`. Registration dates are Kerala dates, whatever the machine's own time zone is. */
process.env.TZ = 'Asia/Kolkata';

const env = process.env;
const path = resolve(env.ORGANISE_DB ?? '.organise/organise.db');
mkdirSync(dirname(path), { recursive: true });
const app = createApp({
  db: openDb(path),
  verify: tokenVerifier({ jwksUrl: env.MM_USERS_JWKS_URL ?? 'http://localhost:8001/.well-known/jwks.json' }),
  publicUrl: env.ORGANISE_PUBLIC_URL,
  allowMove: env.ORGANISE_ALLOW_MOVE === '1',
});
const port = Number(env.PORT ?? 8002);
console.log(`Organise server on :${port}, data in ${path}${env.ORGANISE_ALLOW_MOVE === '1' ? ', phones may move their old data here' : ''}`);

// Bun serves a default export that has `fetch`.
export default {
  port,
  hostname: '0.0.0.0',
  maxRequestBodySize: 12 * 1024 * 1024,
  fetch: (req: Request, server: { requestIP(r: Request): { address: string } | null }) => app.fetch(req, server.requestIP(req)?.address ?? ''),
};
