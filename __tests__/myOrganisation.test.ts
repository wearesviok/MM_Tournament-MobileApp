import { MAX_ORGANISATIONS } from '@/organise/config';
import { ALL_TOURNAMENTS, arrangeTournaments, canAddOrganisation, inMyAccount, isFiltered } from '@/organise/rules';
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

describe('My Organisation tournaments', () => {
  const t = (id: string, createdAt: string, sport: string, startDate: string, endDate = startDate) => ({ id, createdAt, sport, startDate, endDate });
  const list = [
    t('old', '2026-12-01T10:00:00Z', 'cricket', '2027-03-01', '2027-03-05'),
    t('new', '2026-12-19T10:00:00Z', 'football', '2027-01-10', '2027-01-12'),
    t('mid', '2026-12-10T10:00:00Z', 'cricket', '2027-01-01'),
    t('undated', '2026-12-05T10:00:00Z', 'football', ''),
  ];
  const ids = (f: Partial<typeof ALL_TOURNAMENTS>) => arrangeTournaments(list, { ...ALL_TOURNAMENTS, ...f }).map((x) => x.id);

  it('puts the last one added first, or last when asked', () => {
    expect(ids({})).toEqual(['new', 'mid', 'undated', 'old']);
    expect(ids({ order: 'oldest' })).toEqual(['old', 'undated', 'mid', 'new']);
  });
  it('keeps the chosen sports and the ones played within the dates', () => {
    expect(ids({ sports: ['football'] })).toEqual(['new', 'undated']);
    expect(ids({ from: '2027-01-12', to: '2027-03-01' })).toEqual(['new', 'old']);
    expect(ids({ from: '2027-01-01', to: '2027-01-31', sports: ['cricket'] })).toEqual(['mid']);
  });
  it('says when something is chosen', () => {
    expect(isFiltered(ALL_TOURNAMENTS)).toBe(false);
    expect(isFiltered({ ...ALL_TOURNAMENTS, sports: ['cricket'] })).toBe(true);
    expect(isFiltered({ ...ALL_TOURNAMENTS, order: 'oldest' })).toBe(true);
  });
  it('a tournament just created is first in the list', async () => {
    const { server, kcc, goTo } = await setup();
    goTo(new Date(2026, 11, 14));
    const made = await server.createTournament(ARUN, kcc.id, { sport: 'cricket', name: 'Just Added' });
    expect(arrangeTournaments(await server.listOrgTournaments(ARUN))[0]!.id).toBe(made.id);
  });
});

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
