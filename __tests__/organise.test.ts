import { REVIEW_CHECKLIST } from '@/organise/config';
import { addDays, materialChanges, suggestedSchedule, tournamentIssues, ymd } from '@/organise/rules';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { seedOrganise } from './fixtures/seedOrganise';
import { createStore } from '@/organise/server/store';
import { OrganiseError } from '@/organise/server/errors';

const ARUN: Ctx = { userId: 'MM_482913', name: 'Arun Thomas' };
const JITHIN: Ctx = { userId: 'MM_310001', name: 'Jithin Paul' };
const ANJALI: Ctx = { userId: 'MM_310002', name: 'Anjali Menon' };
const MEERA: Ctx = { userId: 'MM_204876', name: 'Meera Nair' };
const STRANGER: Ctx = { userId: 'MM_999999', name: 'Stranger' };
const ADMIN: Ctx = { userId: 'MM_admin01', admin: true };
const ALL = Object.fromEntries(REVIEW_CHECKLIST.map((c) => [c.id, true]));
const fails = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof OrganiseError ? e.code : String(e)),
  );

async function setup() {
  const server = createOrganiseServer({ store: createStore({ now: () => new Date(2026, 11, 13, 10).getTime() }) });
  await seedOrganise(server);
  const [kcc] = await server.myOrganisations(ARUN);
  const [eba] = await server.myOrganisations(MEERA);
  const list = await server.listOrgTournaments(ARUN);
  const byName = (n: string) => list.find((t) => t.name === n)!;
  return { server, kcc: kcc!, eba: eba!, byName, list };
}

describe('organise · seed', () => {
  it('builds tournaments in every state', async () => {
    const { list, kcc, eba } = await setup();
    expect(kcc.status).toBe('verified');
    expect(eba.status).toBe('submitted');
    expect(list.map((t) => t.status).sort()).toEqual(['changes_required', 'draft', 'published', 'published', 'submitted', 'under_review']);
  });
});

describe('organise · gating and permissions', () => {
  it('organisations in review prepare and submit, but only verified ones publish; unsubmitted ones cannot create', async () => {
    const { server, eba, kcc } = await setup();
    const draft = await server.createTournament(MEERA, eba.id, { sport: 'badminton', name: 'Edappally Junior Open' });
    expect(draft.status).toBe('draft');
    const fresh = await server.saveOrganisation(STRANGER, { ...kcc, name: 'Not Yet Submitted Club' });
    expect(await fails(server.createTournament(STRANGER, fresh.id, { sport: 'cricket' }))).toBe('ORG_NOT_VERIFIED');
  });
  it('suspending an organisation blocks creation and hides its tournaments from Explore', async () => {
    const { server, kcc } = await setup();
    expect((await server.publishedTournaments()).map((t) => t.name).sort()).toEqual(['KCC Monsoon T10 Cup', 'KCC Winter Football League']);
    await server.adminReviewOrganisation(ADMIN, kcc.id, 'suspend', 'Complaint under review.');
    expect(await server.publishedTournaments()).toEqual([]);
    expect(await fails(server.createTournament(ARUN, kcc.id, { sport: 'cricket' }))).toBe('ORG_NOT_VERIFIED');
  });
  it('roles: organisers create but cannot publish; viewers and strangers cannot create', async () => {
    const { server, kcc } = await setup();
    const t = await server.createTournament(JITHIN, kcc.id, { sport: 'football' });
    expect(t.status).toBe('draft');
    expect(await fails(server.createTournament(ANJALI, kcc.id, { sport: 'football' }))).toBe('FORBIDDEN');
    expect(await fails(server.createTournament(STRANGER, kcc.id, { sport: 'football' }))).toBe('FORBIDDEN');
    expect(await fails(server.getOrganisation(STRANGER, kcc.id))).toBe('FORBIDDEN');
  });
  it('admin endpoints need an MM Admin', async () => {
    const { server } = await setup();
    expect(await fails(server.adminQueue(ARUN))).toBe('FORBIDDEN');
    expect(await fails(server.adminQueue({ userId: 'MM_482913', admin: true }))).toBe('FORBIDDEN');
    expect((await server.adminQueue(ADMIN)).counts.organisations).toBe(1);
  });
  it('the last owner cannot be removed; members are unique', async () => {
    const { server, kcc } = await setup();
    expect(await fails(server.updateMember(ARUN, kcc.id, ARUN.userId!, null))).toBe('LAST_OWNER');
    expect(await fails(server.addMember(ARUN, kcc.id, { userId: 'MM_310001', name: 'x', role: 'viewer' }))).toBe('DUPLICATE_MEMBER');
  });
  it('a member keeps the MM ID they were added with, and other account ids are refused', async () => {
    const { server, kcc } = await setup();
    await server.addMember(ARUN, kcc.id, { userId: 'MM_k3j9x0a1b2c3d4e5', mmId: 'MM-4827-1936', name: 'Typed Id', role: 'viewer' });
    expect((await server.getOrganisation(ARUN, kcc.id)).members.find((m) => m.userId === 'MM_k3j9x0a1b2c3d4e5')?.mmId).toBe('MM-4827-1936');
    expect((await server.getOrganisation({ userId: 'MM_k3j9x0a1b2c3d4e5', name: 'Typed Id' }, kcc.id)).id).toBe(kcc.id);
    for (const userId of ['MM-310009', 'usr_k3j9x0a1b2c3d4e5', 'MM_']) {
      expect(await fails(server.addMember(ARUN, kcc.id, { userId, name: 'x', role: 'viewer' }))).toBe('VALIDATION');
    }
  });
  it('organisation submission requires the registration certificate and authorisation letter', async () => {
    const { server, kcc } = await setup();
    const o = await server.saveOrganisation(STRANGER, { ...kcc, name: 'New Club' });
    const e = (await server.submitOrganisation(STRANGER, o.id).then(null, (x: OrganiseError) => x)) as OrganiseError;
    expect(e.code).toBe('VALIDATION');
    expect(e.fields?.documents).toBeTruthy();
  });
  it('verified identity fields are locked', async () => {
    const { server, kcc } = await setup();
    expect(await fails(server.saveOrganisation(ARUN, { ...kcc, name: 'Renamed Club' }, kcc.id))).toBe('INVALID_STATUS');
    expect((await server.saveOrganisation(ARUN, { ...kcc, phone: '9847000000' }, kcc.id)).phone).toBe('9847000000');
  });
});

describe('organise · tournament lifecycle', () => {
  it('approval and publication are separate; organisers without publish cannot publish', async () => {
    const { server, byName } = await setup();
    const id = byName('Corporate Cricket Premier League').id;
    expect(await fails(server.publishTournament(ARUN, id))).toBe('INVALID_STATUS');
    expect(await fails(server.adminReviewTournament(ADMIN, id, 'approve', '', { organisation: true }))).toBe('VALIDATION');
    const ok = await server.adminReviewTournament(ADMIN, id, 'approve', '', ALL);
    expect(ok.status).toBe('approved');
    expect((await server.publishedTournaments()).some((t) => t.id === id)).toBe(false);
    expect(await fails(server.publishTournament(JITHIN, id))).toBe('FORBIDDEN');
    expect((await server.publishTournament(ARUN, id)).status).toBe('published');
    expect((await server.publishedTournaments()).some((t) => t.id === id)).toBe(true);
  });
  it('edits are locked while MM reviews; drafts with issues cannot be submitted', async () => {
    const { server, byName } = await setup();
    expect(await fails(server.saveTournament(ARUN, byName('Corporate Cricket Premier League').id, { prizes: undefined }))).toBe('INVALID_STATUS');
    const unnamed = await server.createTournament(ARUN, (await server.myOrganisations(ARUN))[0]!.id, { sport: 'football' });
    expect(await fails(server.submitTournament(ARUN, unnamed.id))).toBe('VALIDATION');
  });
  it('a material change after publishing is logged with before / after and flagged for review', async () => {
    const { server, byName } = await setup();
    const id = byName('KCC Monsoon T10 Cup').id;
    const t = await server.getOrgTournament(ARUN, id);
    const after = await server.saveTournament(ARUN, id, { registration: { ...t.registration, fee: 3000 } }, 7);
    expect(after.changesPendingReview).toBe(true);
    expect(after.audit[0]).toMatchObject({ action: 'material_change', changes: [{ field: 'registration.fee', from: '2500', to: '3000' }] });
    const cleared = await server.adminReviewTournament(ADMIN, id, 'clear_changes');
    expect(cleared.changesPendingReview).toBe(false);
    expect(cleared.status).toBe('published');
  });
  it('venues are snapshots: later venue edits do not change a tournament', async () => {
    const { server, kcc, byName } = await setup();
    const id = byName('KCC Monsoon T10 Cup').id;
    const [home] = (await server.listVenues(ARUN, kcc.id)).filter((v) => v.name === 'KCC Home Ground');
    const edited = await server.saveVenue(ARUN, kcc.id, { ...home!, name: 'KCC Ground (renamed)', address: { ...home!.address, line: 'New road' } }, home!.id);
    expect(edited.status).toBe('pending'); // address changed → verified again
    expect((await server.getOrgTournament(ARUN, id)).venues[0]!.name).toBe('KCC Home Ground');
  });
  it('MM Organised creates a request that is never auto-confirmed', async () => {
    const { server, byName } = await setup();
    const t = await server.getOrgTournament(ARUN, byName('Kochi Pickleball Open').id);
    expect(t.requests).toEqual([expect.objectContaining({ kind: 'mm_organised', status: 'requested', quote: null })]);
  });
  it('service requests follow the lifecycle', async () => {
    const { server, byName } = await setup();
    const [r] = (await server.getOrgTournament(ARUN, byName('Kochi Pickleball Open').id)).requests;
    expect(await fails(server.adminUpdateServiceRequest(ADMIN, r!.id, { status: 'confirmed' }))).toBe('INVALID_STATUS');
    expect(await fails(server.adminUpdateServiceRequest(ADMIN, r!.id, { status: 'quotation_sent' }))).toBe('VALIDATION');
    await server.adminUpdateServiceRequest(ADMIN, r!.id, { status: 'quotation_sent', quote: { amount: 140000, note: '' } });
    expect(await fails(server.adminUpdateServiceRequest(ADMIN, r!.id, { status: 'accepted' }))).toBe('INVALID_STATUS');
    expect((await server.respondToServiceRequest(ARUN, r!.id, 'accept')).status).toBe('accepted');
    expect((await server.adminUpdateServiceRequest(ADMIN, r!.id, { status: 'confirmed' })).status).toBe('confirmed');
    expect(await fails(server.adminUpdateServiceRequest(ADMIN, r!.id, { status: 'assigned' }))).toBe('VALIDATION');
  });
});

describe('organise · rules', () => {
  const today = ymd(new Date(2026, 11, 13));
  it('suggested schedule follows the defaults', () => {
    const s = suggestedSchedule(addDays(today, 45), today, 2);
    // Registration opens on approval (today at the earliest) and closes 4 days before the start.
    expect(s).toMatchObject({ regOpen: today, regClose: addDays(today, 41), fixturesDate: addDays(today, 44), endDate: addDays(today, 46) });
  });
  it('flags schedule ordering problems', async () => {
    const { server, byName } = await setup();
    const t = await server.getOrgTournament(ARUN, byName('KCC Monsoon T10 Cup').id);
    const bad = { ...t, schedule: { ...t.schedule, regClose: t.schedule.startDate } };
    expect(tournamentIssues(bad, today).schedule?.regClose).toBeTruthy();
    expect(materialChanges(t, bad).map((c) => c.field)).toContain('schedule.regClose');
  });
});
