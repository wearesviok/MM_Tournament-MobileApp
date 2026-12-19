import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createApp } from './app';
import { tokenVerifier } from './auth';
import { openDb } from './db';
import { mockDb } from './mock';

/** `pnpm organise:server` (real data), or `pnpm organise:mock` (mock data, in memory). Registration dates are Kerala dates, whatever the machine's own time zone is. */
process.env.TZ = 'Asia/Kolkata';

const env = process.env;
const mock = env.ORGANISE_MOCK === '1';
const port = Number(env.PORT ?? 8002);
const label = mock ? 'mock data' : 'real data';
// Started twice: say so plainly instead of failing on the port.
const running = await fetch(`http://localhost:${port}/health`, { signal: AbortSignal.timeout(1500) })
  .then(async (r) => ((await r.json()) as { data?: string }).data ?? 'ok')
  .catch(() => null);
if (running) {
  console.log(
    running === label
      ? `Already running with ${label}. Nothing to do.`
      : `An Organise server is already running${running === 'ok' ? '' : ` with ${running}`} on :${port}. Stop it first (Ctrl-C in its tab), then run this again for ${label}.`,
  );
  process.exit(0);
}
const path = resolve(env.ORGANISE_DB ?? '.organise/organise.db');
if (!mock) mkdirSync(dirname(path), { recursive: true });
// A phone never moves its own tournaments into the mock data: they would be lost with it.
const allowMove = !mock && env.ORGANISE_ALLOW_MOVE === '1';
const app = createApp({
  db: mock ? await mockDb() : openDb(path),
  verify: tokenVerifier({ jwksUrl: env.MM_USERS_JWKS_URL ?? 'http://localhost:8001/.well-known/jwks.json' }),
  publicUrl: env.ORGANISE_PUBLIC_URL,
  allowMove,
  label,
});
console.log(`Organise server on :${port}, ${mock ? 'MOCK data (in memory, cleared when it stops)' : `data in ${path}`}${allowMove ? ', phones may move their old data here' : ''}`);

// Bun serves a default export that has `fetch`.
export default {
  port,
  hostname: '0.0.0.0',
  maxRequestBodySize: 12 * 1024 * 1024,
  fetch: (req: Request, server: { requestIP(r: Request): { address: string } | null }) => app.fetch(req, server.requestIP(req)?.address ?? ''),
};
