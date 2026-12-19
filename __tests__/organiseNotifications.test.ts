import { REVIEW_CHECKLIST } from '@/organise/config';
import { seedOrganise } from './fixtures/seedOrganise';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import type { FileRef, OrganisationInput } from '@/organise/types';

const NEW: Ctx = { userId: 'MM-700001', name: 'Divya Raj' };
const ADMIN: Ctx = { userId: 'MM-ADMIN-01', admin: true };
const ALL = Object.fromEntries(REVIEW_CHECKLIST.map((c) => [c.id, true]));
const pdf = (name: string): FileRef => ({ uri: `test://${name}`, name: `${name}.pdf`, mimeType: 'application/pdf', sizeBytes: 90_000 });
const face: FileRef = { uri: 'test://face.jpg', name: 'face.jpg', mimeType: 'image/jpeg', sizeBytes: 60_000 };

const club = (over: Partial<OrganisationInput> = {}): OrganisationInput => ({
  name: 'Vyttila Shuttlers',
  type: 'club',
  logo: null,
  sports: ['badminton'],
  registrationNumber: 'VS/EKM/77',
  address: { line: 'Near Vyttila Hub', city: 'Kochi', district: 'Ernakulam', state: 'Kerala', pin: '682019' },
  phone: '9847011111',
  email: 'hello@vyttilashuttlers.in',
  website: '',
  representative: { name: '', designation: 'Secretary', idType: '', idNumber: '', self: true },
  ...over,
});

async function setup() {
  const server = createOrganiseServer({ store: createStore({ now: () => new Date(2026, 11, 13, 10).getTime() }) });
  await seedOrganise(server);
  return server;
}
type Server = Awaited<ReturnType<typeof setup>>;
const register = (server: Server) =>
  server.registerOrganisation(NEW, club(), [
    { kind: 'registration', file: pdf('reg') },
    { kind: 'authorisation', file: pdf('auth') },
  ]);
const events = async (server: Server) => (await server.myNotifications(NEW)).map((n) => n.event);
const checksOf = async (server: Server, orgId: string) => (await server.adminQueue(ADMIN)).checks.filter((c) => c.orgId === orgId);

describe('Profile › Organiser accounts', () => {
  it('lists only the accounts the user has', async () => {
    const server = await setup();
    expect(await server.organiserAccounts(NEW)).toEqual([]);
    await register(server);
    const [org] = await server.organiserAccounts(NEW);
    expect(org).toMatchObject({ kind: 'organisation', name: 'Vyttila Shuttlers', detail: 'Sports Club · you are secretary', status: 'in_review', canManage: true, fix: null });
    expect(org!.checks.map((c) => [c.label, c.status])).toEqual([
      ['Organisation details', 'wait'],
      ['You (representative)', 'wait'],
      ['Registration certificate', 'wait'],
      ['Authorisation letter', 'wait'],
    ]);
  });

  it('needs changes carries the reviewer’s message and the field to fix', async () => {
    const server = await setup();
    const o = await register(server);
    const rep = (await checksOf(server, o.id)).find((c) => c.check === 'representative')!;
    await server.adminReviewCheck(ADMIN, rep.id, 'request_changes', 'The authorisation letter is not signed.');
    const [org] = await server.organiserAccounts(NEW);
    expect(org!.status).toBe('needs_changes');
    expect(org!.fix).toBe('representative');
    expect(org!.checks.find((c) => c.id === 'representative')).toMatchObject({ status: 'bad', note: 'The authorisation letter is not signed.' });
  });

  it('verified shows the date', async () => {
    const server = await setup();
    const o = await register(server);
    await server.adminReviewOrganisation(ADMIN, o.id, 'verify');
    const [org] = await server.organiserAccounts(NEW);
    expect(org!.status).toBe('verified');
    expect(org!.verifiedAt).toBeTruthy();
    expect(org!.checks.every((c) => c.status === 'ok')).toBe(true);
  });

  it('an individual account shows how the identity was verified', async () => {
    const server = await setup();
    await server.saveIndividualProfile(NEW, {
      name: 'Divya Raj',
      photo: face,
      email: 'divya@example.in',
      address: 'Kadavanthra, Kochi',
      district: 'Ernakulam',
      localBody: 'Kochi Corporation',
    });
    await server.verifyIdentity(NEW, 'digilocker');
    const [me] = await server.organiserAccounts(NEW);
    expect(me).toMatchObject({ kind: 'individual', status: 'verified', detail: 'Identity verified · Aadhaar via DigiLocker' });
  });

  it('documents can be replaced while the organisation is in review', async () => {
    const server = await setup();
    const o = await register(server);
    const next = await server.replaceOrgDocument(NEW, o.id, 'authorisation', pdf('auth-signed'));
    expect(next.documents.find((d) => d.kind === 'authorisation')?.file.name).toBe('auth-signed.pdf');
  });
});

describe('Verification notifications', () => {
  it('submit, needs changes and verified each notify the organisation’s owners', async () => {
    const server = await setup();
    const o = await register(server);
    expect(await events(server)).toContain('org_submitted');
    const [orgCheck] = await checksOf(server, o.id);
    await server.adminReviewCheck(ADMIN, orgCheck!.id, 'request_changes', 'Registration number does not match.');
    const list = await server.myNotifications(NEW);
    expect(list.find((n) => n.event === 'org_needs_changes')).toMatchObject({
      title: 'Vyttila Shuttlers needs a change',
      body: 'Registration number does not match.',
      link: '/profile',
      tone: 'bad',
    });
    // Fixed and resubmitted: both checks pass.
    await server.registerOrganisation(
      NEW,
      club({ registrationNumber: 'VS/EKM/78' }),
      [
        { kind: 'registration', file: pdf('reg-2') },
        { kind: 'authorisation', file: pdf('auth') },
      ],
      o.id,
    );
    for (const c of await checksOf(server, o.id)) if (c.status !== 'verified') await server.adminReviewCheck(ADMIN, c.id, 'verify');
    const ok = (await server.myNotifications(NEW)).find((n) => n.event === 'org_verified');
    expect(ok).toMatchObject({ title: 'Vyttila Shuttlers is verified', link: '/profile', tone: 'ok' });
  });

  it('tournament details approved links to the tournament', async () => {
    const server = await setup();
    const o = await register(server);
    const t = await server.createTournament(NEW, o.id, { sport: 'badminton', name: 'Vyttila Shuttle Open' });
    await server.setTournamentVenues(NEW, t.id, [{ venueId: 'ven_mm_rsc', primary: true }]);
    await server.submitTournament(NEW, t.id);
    await server.adminReviewTournament(ADMIN, t.id, 'approve', '', ALL);
    const n = (await server.myNotifications(NEW)).find((x) => x.event === 'tournament_check_passed');
    expect(n).toMatchObject({ title: 'Tournament details approved', body: 'Vyttila Shuttle Open passed the details check.', tone: 'ok' });
    expect(n!.link).toContain(t.id);
  });

  it('the Verification updates switch is on by default and silences verification events when off', async () => {
    const server = await setup();
    expect(await server.notificationPrefs(NEW)).toEqual({ verificationUpdates: true });
    await server.setNotificationPrefs(NEW, { verificationUpdates: false });
    const o = await register(server);
    await server.adminReviewOrganisation(ADMIN, o.id, 'verify');
    const ev = await events(server);
    expect(ev).not.toContain('org_submitted');
    expect(ev).not.toContain('org_verified');
  });
});
