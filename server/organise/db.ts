import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export type StoredFile = { id: string; name: string; mimeType: string; sizeBytes: number; body: Uint8Array };

/** One SQLite file: the Organise data (one JSON document, written in one step) and the uploaded photos and papers. */
export function openDb(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, body BLOB NOT NULL, at INTEGER NOT NULL);
  `);
  const read = db.prepare('SELECT value FROM kv WHERE key = ?');
  const write = db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const get = (key: string) => (read.get(key) as { value: string } | undefined)?.value ?? null;
  const set = (key: string, value: string) => void write.run(key, value);
  return {
    get,
    set,
    /** Signs photo links. Made once and kept, so links survive a restart. */
    secret(): string {
      const saved = get('secret');
      if (saved) return saved;
      const made = randomBytes(32).toString('hex');
      set('secret', made);
      return made;
    },
    addFile(f: StoredFile, owner: string, at: number) {
      db.prepare('INSERT INTO files (id, owner, name, mime, size, body, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(f.id, owner, f.name, f.mimeType, f.sizeBytes, f.body, at);
    },
    fileInfo(id: string): Omit<StoredFile, 'body'> | null {
      const r = db.prepare('SELECT name, mime, size FROM files WHERE id = ?').get(id) as { name: string; mime: string; size: number } | undefined;
      return r ? { id, name: r.name, mimeType: r.mime, sizeBytes: r.size } : null;
    },
    file(id: string): StoredFile | null {
      const r = db.prepare('SELECT name, mime, size, body FROM files WHERE id = ?').get(id) as { name: string; mime: string; size: number; body: Uint8Array } | undefined;
      return r ? { id, name: r.name, mimeType: r.mime, sizeBytes: r.size, body: r.body } : null;
    },
    close: () => db.close(),
  };
}
export type Db = ReturnType<typeof openDb>;
