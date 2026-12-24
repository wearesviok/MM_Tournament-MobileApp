import { createServer } from 'node:http';
import pg from 'pg';
import { tokenVerifier } from '../organise/auth';
import { createSquadApp } from './app';

/** `pnpm squad:server`. Needs PostgreSQL (SQUAD_DATABASE_URL); the one table is made on start. */
process.env.TZ = 'Asia/Kolkata';
const env = process.env;

const db = new pg.Client({ connectionString: env.SQUAD_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5434/mm_tournaments' });
await db.connect();
await db.query('CREATE TABLE IF NOT EXISTS squad_state (id integer PRIMARY KEY, state jsonb NOT NULL, saved_at timestamptz NOT NULL)');

const app = await createSquadApp({
  verify: tokenVerifier({ jwksUrl: env.MM_USERS_JWKS_URL ?? 'http://localhost:8001/.well-known/jwks.json' }),
  load: async () => {
    const r = await db.query('SELECT state::text AS state FROM squad_state WHERE id = 1');
    return r.rows[0]?.state ?? null;
  },
  save: async (state) => {
    await db.query('INSERT INTO squad_state VALUES (1, $1, now()) ON CONFLICT (id) DO UPDATE SET state = $1, saved_at = now()', [state]);
  },
});

const MAX_BODY = 8 * 1024 * 1024;
const origins = (env.SQUAD_CORS_ORIGINS ?? 'http://localhost:8081').split(',');

createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && origins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
  }
  const reply = (status: number, body: unknown) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) return reply(413, { error: { code: 'VALIDATION', message: 'That is too large.' } });
      chunks.push(c);
    }
    const url = new URL(req.url ?? '/', 'http://squad');
    let body: unknown;
    if (req.headers['content-type']?.startsWith('multipart/form-data')) {
      // The badge photo: kept inside the document as a data URL.
      const form = await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': req.headers['content-type'] } }).formData();
      const photo = form.get('photo') as File | null;
      body = photo ? { photo: { uri: `data:${photo.type};base64,${Buffer.from(await photo.arrayBuffer()).toString('base64')}`, mimeType: photo.type, sizeBytes: photo.size } } : {};
    } else if (chunks.length) body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    const out = await app.handle({ method: req.method ?? 'GET', path: url.pathname, query: Object.fromEntries(url.searchParams), body, token });
    reply(out.status, out.body);
  } catch {
    reply(400, { error: { code: 'VALIDATION', message: 'That request could not be read.' } });
  }
}).listen(Number(env.PORT ?? 8003), '0.0.0.0', () => console.log(`Squad server on :${env.PORT ?? 8003}`));
