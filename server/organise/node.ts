import { createServer } from 'node:http';
import pg from 'pg';
import { createApp } from './app';
import { tokenVerifier } from './auth';
import { openPgDb } from './pgdb';

/** `pnpm organise:pg`: the Organise server on Node with PostgreSQL (main.ts is the Bun + SQLite one). */
process.env.TZ = 'Asia/Kolkata';
const env = process.env;

const client = new pg.Client({ connectionString: env.ORGANISE_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5434/mm_tournaments' });
await client.connect();
const app = createApp({
  db: await openPgDb(client),
  verify: tokenVerifier({ jwksUrl: env.MM_USERS_JWKS_URL ?? 'http://localhost:8001/.well-known/jwks.json' }),
  publicUrl: env.ORGANISE_PUBLIC_URL,
  allowMove: env.ORGANISE_ALLOW_MOVE === '1',
});

const MAX_BODY = 12 * 1024 * 1024;
const port = Number(env.PORT ?? 8002);
createServer(async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) return void res.writeHead(413).end();
      chunks.push(c);
    }
    const request = new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const out = await app.fetch(request, req.socket.remoteAddress ?? '');
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500).end();
  }
}).listen(port, '0.0.0.0', () => console.log(`Organise server on :${port}, data in PostgreSQL`));
