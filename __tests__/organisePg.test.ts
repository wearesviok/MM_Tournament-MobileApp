/// <reference types="jest" />
import { openPgDb } from '../server/organise/pgdb';

/** Just enough of PostgreSQL for the statements pgdb.ts sends. */
function fakePg() {
  const kv = new Map<string, string>();
  const files = new Map<string, any>();
  const query = async (sql: string, v: any[] = []) => {
    if (sql.startsWith('SELECT key')) return { rows: [...kv].map(([key, value]) => ({ key, value })) };
    if (sql.startsWith('SELECT id')) return { rows: [...files.values()].map(({ body, ...f }) => f) };
    if (sql.startsWith('SELECT body')) return { rows: files.has(v[0]) ? [{ body: files.get(v[0]).body }] : [] };
    if (sql.startsWith('INSERT INTO organise_kv')) kv.set(v[0], v[1]);
    if (sql.startsWith('INSERT INTO organise_files')) files.set(v[0], { id: v[0], owner: v[1], name: v[2], mime: v[3], size: v[4], body: v[5] });
    return { rows: [] };
  };
  return { query };
}

test('keeps the data, the signing secret and files across a restart', async () => {
  const pg = fakePg();
  const db = await openPgDb(pg);
  const secret = db.secret();
  await db.set('data', '{"a":1}');
  await db.addFile({ id: 'file_1', name: 'id.png', mimeType: 'image/png', sizeBytes: 3, body: new Uint8Array([1, 2, 3]) }, 'MM_a', 5);
  const again = await openPgDb(pg);
  expect(again.get('data')).toBe('{"a":1}');
  expect(again.secret()).toBe(secret);
  expect(again.fileInfo('file_1')).toEqual({ id: 'file_1', name: 'id.png', mimeType: 'image/png', sizeBytes: 3 });
  expect((await again.file('file_1'))!.body).toEqual(new Uint8Array([1, 2, 3]));
  expect(await again.file('nope')).toBeNull();
});
