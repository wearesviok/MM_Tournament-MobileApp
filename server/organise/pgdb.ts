import { randomBytes } from 'node:crypto';
import type { StoredFile } from './db';

type Query = { query: (sql: string, values?: unknown[]) => Promise<{ rows: any[] }> };

export type PgDb = Awaited<ReturnType<typeof openPgDb>>;

/**
 * The Organise data in PostgreSQL, with the same shape as the SQLite one (db.ts). The document and the file details
 * are held in memory and written through, so run one instance only.
 */
export async function openPgDb(pg: Query) {
  await pg.query('CREATE TABLE IF NOT EXISTS organise_kv (key text PRIMARY KEY, value text NOT NULL)');
  await pg.query('CREATE TABLE IF NOT EXISTS organise_files (id text PRIMARY KEY, owner text NOT NULL, name text NOT NULL, mime text NOT NULL, size integer NOT NULL, body bytea NOT NULL, at bigint NOT NULL)');
  const kv = new Map<string, string>((await pg.query('SELECT key, value FROM organise_kv')).rows.map((r) => [r.key, r.value]));
  const info = new Map<string, Omit<StoredFile, 'body'>>(
    (await pg.query('SELECT id, name, mime, size FROM organise_files')).rows.map((r) => [r.id, { id: r.id, name: r.name, mimeType: r.mime, sizeBytes: r.size }]),
  );
  const set = async (key: string, value: string) => {
    await pg.query('INSERT INTO organise_kv (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2', [key, value]);
    kv.set(key, value);
  };
  if (!kv.has('secret')) await set('secret', randomBytes(32).toString('hex'));
  return {
    get: (key: string) => kv.get(key) ?? null,
    set,
    /** Signs photo links. Made once and kept, so links survive a restart. */
    secret: () => kv.get('secret')!,
    async addFile(f: StoredFile, owner: string, at: number) {
      await pg.query('INSERT INTO organise_files (id, owner, name, mime, size, body, at) VALUES ($1, $2, $3, $4, $5, $6, $7)', [f.id, owner, f.name, f.mimeType, f.sizeBytes, Buffer.from(f.body), at]);
      info.set(f.id, { id: f.id, name: f.name, mimeType: f.mimeType, sizeBytes: f.sizeBytes });
    },
    fileInfo: (id: string) => info.get(id) ?? null,
    async file(id: string): Promise<StoredFile | null> {
      const meta = info.get(id);
      const row = meta && (await pg.query('SELECT body FROM organise_files WHERE id = $1', [id])).rows[0];
      return row ? { ...meta, body: new Uint8Array(row.body) } : null;
    },
    close: () => {},
  };
}
