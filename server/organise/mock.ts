import { createOrganiseServer } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import { seedOrganise } from '@/organise/server/seed';
import { openDb } from './db';
import { mapFiles } from './files';

/** The mock club belongs to the demo organiser of mm-users (`seed_users`), so it can be managed after signing in as them. */
const CLUB_OWNER = { seed: 'MM_482913', demo: 'MM_demoorganiser001' };
const PAPER = new TextEncoder().encode('%PDF-1.4\n% Mock paper, not a real document\n%%EOF\n');

/**
 * Mock data for `pnpm organise:mock`: a club, an individual organiser and tournaments in every state, with dates
 * around today. It lives in memory only. The real database is never opened, and stopping the server clears it.
 */
export async function mockDb() {
  const server = createOrganiseServer({ store: createStore() });
  await seedOrganise(server);
  const db = openDb(':memory:');
  const id = `file_${'0'.repeat(32)}`;
  db.addFile({ id, name: 'mock.pdf', mimeType: 'application/pdf', sizeBytes: PAPER.length, body: PAPER }, 'mock', Date.now());
  const data = JSON.parse(JSON.stringify(server.store.data).replaceAll(CLUB_OWNER.seed, CLUB_OWNER.demo)) as Record<string, unknown>;
  const individuals = data.individuals as Record<string, { photo: unknown }>;
  for (const p of Object.values(individuals)) p.photo = null;
  db.set('data', JSON.stringify(mapFiles(data, (f) => (f.uri.startsWith('seed:') ? { ...f, uri: `mmfile:${id}` } : f))));
  return db;
}
