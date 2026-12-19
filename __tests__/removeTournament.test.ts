import { WITHDRAW_NOTE_MIN } from '@/organise/config';
import { removalOf } from '@/organise/rules';
import { OrganiseError } from '@/organise/server/errors';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import { seedOrganise } from './fixtures/seedOrganise';

const ARUN: Ctx = { userId: 'MM_482913', name: 'Arun Thomas' };
const ANJALI: Ctx = { userId: 'MM_310002', name: 'Anjali Menon' };
const STRANGER: Ctx = { userId: 'MM_999999', name: 'Stranger' };
const ADMIN: Ctx = { userId: 'MM_admin01', admin: true };
const WHY = 'The ground is flooded.';
const fails = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof OrganiseError ? e.code : String(e)),
  );

async function setup() {
  const store = createStore({ now: () => new Date(2026, 11, 13, 10).getTime() });
  const server = createOrganiseServer({ store });
  await seedOrganise(server);
  const mine = () => server.listOrgTournaments(ARUN);
  const list = await mine();
  return { store, server, mine, draft: list.find((t) => t.status === 'draft')!, published: list.find((t) => t.name === 'KCC Monsoon T10 Cup')! };
}

describe('the ✕ on an organiser\'s tournament', () => {
  it('deletes drafts, asks for anything Mera Maidaan has, and leaves finished ones alone', () => {
    const of = (status: Parameters<typeof removalOf>[0]['status'], phase: Parameters<typeof removalOf>[0]['phase'] = null, asked = false) =>
      removalOf({ status, phase, withdrawal: asked ? { note: WHY, by: 'Arun', at: '' } : null });
    expect([of('draft'), of('rejected'), of('withdrawn')]).toEqual(['delete', 'delete', 'delete']);
    expect([of('submitted'), of('under_review'), of('changes_required'), of('approved'), of('published', 'live')]).toEqual(Array(5).fill('ask'));
    expect(of('published', 'registration_open', true)).toBe('asked');
    expect(of('published', 'completed')).toBeNull();
  });

  it('deletes a draft for someone who may, and only a draft', async () => {
    const { server, mine, draft, published } = await setup();
    expect(await fails(server.deleteTournament(STRANGER, draft.id))).toBe('FORBIDDEN');
    expect(await fails(server.deleteTournament(ANJALI, draft.id))).toBe('FORBIDDEN');
    expect(await fails(server.deleteTournament(ARUN, published.id))).toBe('INVALID_STATUS');
    await server.deleteTournament(ARUN, draft.id);
    expect((await mine()).some((t) => t.id === draft.id)).toBe(false);
  });

  it('shows the ✕ only to members who can act on it', async () => {
    const { server, mine } = await setup();
    expect((await mine()).every((t) => t.canRemove)).toBe(true);
    expect((await server.listOrgTournaments(ANJALI)).some((t) => t.canRemove)).toBe(false);
  });
});

describe('asking Mera Maidaan to withdraw a published tournament', () => {
  it('needs a comment, reaches the admin, and players still see it until then', async () => {
    const { server, mine, published } = await setup();
    expect(await fails(server.requestWithdrawal(ARUN, published.id, 'x'.repeat(WITHDRAW_NOTE_MIN - 1)))).toBe('VALIDATION');
    expect(await fails(server.requestWithdrawal(STRANGER, published.id, WHY))).toBe('FORBIDDEN');
    await server.requestWithdrawal(ARUN, published.id, WHY);
    expect(await fails(server.requestWithdrawal(ARUN, published.id, WHY))).toBe('CONFLICT');
    const q = await server.adminQueue(ADMIN);
    expect(q.counts.withdrawals).toBe(1);
    expect(q.withdrawals[0]).toMatchObject({ id: published.id, withdrawal: { note: WHY, by: 'Arun Thomas' } });
    expect((await mine()).find((t) => t.id === published.id)!.withdrawal?.note).toBe(WHY);
    expect((await server.publishedTournaments()).some((t) => t.id === published.id)).toBe(true);
  });

  it('can be taken back', async () => {
    const { server, published } = await setup();
    await server.requestWithdrawal(ARUN, published.id, WHY);
    await server.cancelWithdrawal(ARUN, published.id);
    expect((await server.adminQueue(ADMIN)).withdrawals).toEqual([]);
    expect(await fails(server.cancelWithdrawal(ARUN, published.id))).toBe('INVALID_STATUS');
  });

  it('accepted: players no longer see it, its teams are told, and the organiser can delete it', async () => {
    const { server, store, mine, published } = await setup();
    const captains = Object.values(store.data.entries).filter((e) => e.tournamentId === published.id && ['pending', 'approved'].includes(e.status));
    expect(captains.length).toBeGreaterThan(0);
    await server.requestWithdrawal(ARUN, published.id, WHY);
    expect((await server.adminQueue(ADMIN)).withdrawals[0]!.teams).toBe(captains.length);
    expect(await fails(server.adminReviewWithdrawal(ARUN, published.id, 'accept'))).toBe('FORBIDDEN');
    await server.adminReviewWithdrawal(ADMIN, published.id, 'accept');
    expect((await server.publishedTournaments()).some((t) => t.id === published.id)).toBe(false);
    expect((await mine()).find((t) => t.id === published.id)).toMatchObject({ status: 'withdrawn', withdrawal: null });
    const told = store.data.notifications.filter((n) => n.title === `${published.name} won’t take place`).map((n) => n.userId);
    expect(told.sort()).toEqual([...new Set(captains.map((e) => e.captainId))].sort());
    const captain: Ctx = { userId: captains[0]!.captainId };
    expect((await server.myEntries(captain)).some((e) => e.tournamentId === published.id)).toBe(false);
    await server.deleteTournament(ARUN, published.id);
    expect(Object.values(store.data.entries).some((e) => e.tournamentId === published.id)).toBe(false);
    expect((await mine()).some((t) => t.id === published.id)).toBe(false);
    await server.adminComplaints(ADMIN);
    await server.adminAudit(ADMIN);
  });

  it('kept: the organiser is told why and it stays published', async () => {
    const { server, store, mine, published } = await setup();
    await server.requestWithdrawal(ARUN, published.id, WHY);
    expect(await fails(server.adminReviewWithdrawal(ADMIN, published.id, 'keep'))).toBe('VALIDATION');
    await server.adminReviewWithdrawal(ADMIN, published.id, 'keep', 'Teams have already paid.');
    expect((await mine()).find((t) => t.id === published.id)).toMatchObject({ status: 'published', withdrawal: null });
    expect(store.data.notifications.some((n) => n.userId === ARUN.userId && n.body === 'Teams have already paid.')).toBe(true);
  });
});
