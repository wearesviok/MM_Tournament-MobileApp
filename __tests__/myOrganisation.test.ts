import { MAX_ORGANISATIONS } from '@/organise/config';
import { canAddOrganisation, inMyAccount } from '@/organise/rules';
import { OrganiseError } from '@/organise/server/errors';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import { seedOrganise } from './fixtures/seedOrganise';

const ARUN: Ctx = { userId: 'MM_482913', name: 'Arun Thomas' };
const JITHIN: Ctx = { userId: 'MM_310001', name: 'Jithin Paul' };
const MEERA: Ctx = { userId: 'MM_204876', name: 'Meera Nair' };
const STRANGER: Ctx = { userId: 'MM_999999', name: 'Stranger' };
const ADMIN: Ctx = { userId: 'MM_admin01', admin: true };
const fails = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof OrganiseError ? e.code : String(e)),
  );

async function setup() {
  let now = new Date(2026, 11, 13, 10).getTime();
  const store = createStore({ now: () => now });
  const server = createOrganiseServer({ store });
  await seedOrganise(server);
  const [kcc] = await server.myOrganisations(ARUN);
  const [eba] = await server.myOrganisations(MEERA);
  return { server, store, kcc: kcc!, eba: eba!, goTo: (d: Date) => (now = d.getTime()) };
}

describe('My Organisation', () => {
  it('is only for organisations Mera Maidaan has verified', async () => {
    const { server, kcc, eba } = await setup();
    expect(inMyAccount(kcc)).toBe(true);
    expect(inMyAccount(eba)).toBe(false); // sent, still being checked
    for (const status of ['not_submitted', 'under_review', 'changes_required', 'rejected', 'suspended'] as const) expect(inMyAccount({ status })).toBe(false);
    expect((await server.myOrganisations(STRANGER)).filter(inMyAccount)).toEqual([]);
  });

  it('an account owns up to 4 organisations, and deleting one makes room', async () => {
    const { server, kcc } = await setup();
    for (let i = 1; i <= MAX_ORGANISATIONS; i++) {
      expect(canAddOrganisation(await server.myOrganisations(STRANGER))).toBe(true);
      await server.saveOrganisation(STRANGER, { ...kcc, name: `Club ${i}` });
    }
    const four = await server.myOrganisations(STRANGER);
    expect(canAddOrganisation(four)).toBe(false);
    expect(await fails(server.saveOrganisation(STRANGER, { ...kcc, name: 'Club 5' }))).toBe('CONFLICT');
    // Editing one of the four still works.
    expect((await server.saveOrganisation(STRANGER, { ...kcc, name: 'Club One' }, four[0]!.id)).name).toBe('Club One');
    await server.deleteOrganisation(STRANGER, four[0]!.id);
    expect((await server.saveOrganisation(STRANGER, { ...kcc, name: 'Club 5' })).name).toBe('Club 5');
  });

  it('only the owner deletes it', async () => {
    const { server, kcc } = await setup();
    expect(await fails(server.deleteOrganisation(STRANGER, kcc.id))).toBe('FORBIDDEN');
    expect(await fails(server.deleteOrganisation(JITHIN, kcc.id))).toBe('FORBIDDEN');
  });

  it('is kept while a tournament is open, running or with Mera Maidaan', async () => {
    const { server, kcc } = await setup();
    expect(await fails(server.deleteOrganisation(ARUN, kcc.id))).toBe('INVALID_STATUS');
    expect(await server.myOrganisations(ARUN)).toHaveLength(1);
  });

  it('once its tournaments are over it goes, and players keep the finished ones', async () => {
    const { server, store, kcc, goTo } = await setup();
    goTo(new Date(2027, 11, 1));
    for (const t of Object.values(store.data.tournaments)) if (t.orgId === kcc.id && ['submitted', 'under_review'].includes(t.status)) t.status = 'draft';
    const finished = (await server.publishedTournaments()).filter((t) => t.orgName === kcc.name).length;
    expect(finished).toBe(2);
    await server.deleteOrganisation(ARUN, kcc.id);
    expect(await server.myOrganisations(ARUN)).toEqual([]);
    expect((await server.organiserAccounts(ARUN)).filter((a) => a.kind === 'organisation')).toEqual([]);
    expect(await fails(server.getOrganisation(ARUN, kcc.id))).toBe('FORBIDDEN');
    expect((await server.publishedTournaments()).filter((t) => t.orgName === kcc.name)).toHaveLength(finished);
    expect(Object.values(store.data.tournaments).filter((t) => t.orgId === kcc.id && t.status !== 'published')).toEqual([]);
    const left = store.data.organisations[kcc.id]!;
    expect([left.phone, left.email, left.documents, left.representative.name]).toEqual(['', '', [], '']);
  });

  it('one that was still being checked leaves the MM queue', async () => {
    const { server, eba } = await setup();
    await server.deleteOrganisation(MEERA, eba.id);
    const q = await server.adminQueue(ADMIN);
    expect(q.organisations.some((o) => o.id === eba.id)).toBe(false);
    expect(q.checks.some((c) => c.orgId === eba.id)).toBe(false);
  });
});
