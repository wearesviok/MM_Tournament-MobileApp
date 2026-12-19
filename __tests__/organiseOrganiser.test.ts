import './fixtures/officials';
import { pinLookup, REVIEW_CHECKLIST } from '@/organise/config';
import { defaultDraft, issueCount, managementIssues, tournamentIssues, ymd } from '@/organise/rules';
import { OrganiseError } from '@/organise/server/errors';
import { seedOrganise } from './fixtures/seedOrganise';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import type { FileRef, OrganisationInput, VenueSnapshot } from '@/organise/types';

const ANAND: Ctx = { userId: 'MM-551204', name: 'Anand Krishnan' };
const RAHUL: Ctx = { userId: 'MM-551301', name: 'Rahul Menon' };
const NEW: Ctx = { userId: 'MM-700001', name: 'Divya Raj' };
const ADMIN: Ctx = { userId: 'MM-ADMIN-01', admin: true };
const ALL = Object.fromEntries(REVIEW_CHECKLIST.map((c) => [c.id, true]));
const TODAY = ymd(new Date(2026, 11, 13));
const face: FileRef = { uri: 'test://face.jpg', name: 'face.jpg', mimeType: 'image/jpeg', sizeBytes: 60_000 };
const pdf = (name: string): FileRef => ({ uri: `test://${name}`, name: `${name}.pdf`, mimeType: 'application/pdf', sizeBytes: 90_000 });
const fails = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof OrganiseError ? e.code : String(e)),
  );
const error = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: OrganiseError) => e,
  );

async function setup() {
  const server = createOrganiseServer({ store: createStore({ now: () => new Date(2026, 11, 13, 10).getTime() }) });
  await seedOrganise(server);
  const mine = await server.listOrgTournaments(ANAND);
  const byName = (n: string) => mine.find((t) => t.name === n)!;
  return { server, byName };
}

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

/** A new individual organiser with a verified identity and an empty draft. */
async function individualDraft(server: Awaited<ReturnType<typeof setup>>['server']) {
  await server.saveIndividualProfile(NEW, {
    name: 'Divya Raj',
    photo: face,
    email: 'divya@example.in',
    address: 'Kadavanthra, Kochi',
    district: 'Ernakulam',
    localBody: 'Kochi Corporation',
    phone: '9400012345',
  });
  await server.verifyIdentity(NEW, 'digilocker');
  return server.createIndividualTournament(NEW, { sport: 'badminton', name: 'Kadavanthra Doubles Cup' });
}

describe('organiser type · individual organisers', () => {
  it('an individual without a profile photo is blocked, even with a verified identity', async () => {
    const { server } = await setup();
    await server.saveIndividualProfile(NEW, {
      name: 'Divya Raj',
      photo: null,
      email: 'divya@example.in',
      address: 'Kadavanthra, Kochi',
      district: 'Ernakulam',
      localBody: 'Kochi Corporation',
    });
    await server.verifyIdentity(NEW, 'digilocker');
    const e = await error(server.createIndividualTournament(NEW, { sport: 'badminton' }));
    expect(e?.code).toBe('VALIDATION');
    expect(e?.message).toBe('Add a profile photo to continue');
    expect(e?.fields).toEqual({ photo: 'Add a profile photo to continue' });
  });

  it('without a photo or an identity, both errors are reported together', async () => {
    const { server } = await setup();
    await server.saveIndividualProfile(NEW, {
      name: 'Divya Raj',
      photo: null,
      email: 'divya@example.in',
      address: 'Kadavanthra, Kochi',
      district: 'Ernakulam',
      localBody: 'Kochi Corporation',
    });
    const e = await error(server.createIndividualTournament(NEW, { sport: 'badminton' }));
    expect(e?.fields).toEqual({ photo: 'Add a profile photo to continue', identity: 'Verify your identity to continue' });
  });

  it('an individual needs a verified (or uploaded) identity before a request', async () => {
    const { server } = await setup();
    await server.saveIndividualProfile(NEW, {
      name: 'Divya Raj',
      photo: face,
      email: 'divya@example.in',
      address: 'Kadavanthra, Kochi',
      district: 'Ernakulam',
      localBody: 'Kochi Corporation',
    });
    const e = await error(server.createIndividualTournament(NEW, { sport: 'badminton' }));
    expect(e?.code).toBe('VALIDATION');
    expect(e?.message).toBe('Verify your identity to continue');
    const uploaded = await server.verifyIdentity(NEW, 'upload', pdf('aadhaar'));
    expect(uploaded.identity.status).toBe('pending');
    expect((await server.createIndividualTournament(NEW, { sport: 'badminton' })).management.model).toBe('mm_managed');
  });

  it('the model is always MM Managed, and the server rejects any other', async () => {
    const { server } = await setup();
    const t = await individualDraft(server);
    expect(t.management.model).toBe('mm_managed');
    for (const model of ['organisation', 'supported', 'mm_organised'] as const)
      expect(await fails(server.saveTournament(NEW, t.id, { management: { ...t.management, model } }))).toBe('VALIDATION');
    // …and an organisation can never pick it.
    const [ksc] = await server.myOrganisations(RAHUL);
    const ot = await server.createTournament(RAHUL, ksc!.id, { sport: 'badminton' });
    expect(await fails(server.saveTournament(RAHUL, ot.id, { management: { ...ot.management, model: 'mm_managed' } }))).toBe('VALIDATION');
  });

  it('an individual cannot publish, assign officials or run operations', async () => {
    const { server, byName } = await setup();
    const id = byName('Thrippunithura Open Shuttle Cup').id;
    expect(await fails(server.publishTournament(ANAND, id))).toBe('FORBIDDEN');
    expect(await fails(server.bookOfficial(ANAND, id, 'off-reshma'))).toBe('FORBIDDEN');
    expect(await fails(server.generateFixtures(ANAND, id))).toBe('FORBIDDEN');
    expect(await fails(server.postAnnouncement(ANAND, id, 'Courts change to Hill Palace.'))).toBe('FORBIDDEN');
    // Nobody else can see or edit Anand's request.
    expect(await fails(server.getOrgTournament(RAHUL, id))).toBe('FORBIDDEN');
  });

  it('enforces the stage order: confirmed needs the quotation accepted and the agreement signed', async () => {
    const { server, byName } = await setup();
    const id = byName('Thrippunithura Open Shuttle Cup').id;
    let t = await server.getOrgTournament(ANAND, id);
    expect(t.stage).toBe('quotation_sent');
    const r = t.requests.find((x) => x.kind === 'mm_managed')!;
    expect(r.quote).toMatchObject({ amount: 38500 });
    // MM can't approve or confirm yet, and the agreement can't be signed before accepting.
    expect(await fails(server.adminReviewTournament(ADMIN, id, 'approve', '', ALL))).toBe('INVALID_STATUS');
    expect(await fails(server.signAgreement(ANAND, r.id))).toBe('INVALID_STATUS');
    await server.respondToServiceRequest(ANAND, r.id, 'accept');
    expect((await server.getOrgTournament(ANAND, id)).stage).toBe('awaiting_confirmation');
    expect(await fails(server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'confirmed' }))).toBe('INVALID_STATUS');
    expect((await server.signAgreement(ANAND, r.id)).status).toBe('confirmed');
    t = await server.getOrgTournament(ANAND, id);
    expect(t.stage).toBe('confirmed');
    // Now MM approves and publishes it (individuals never do).
    await server.adminReviewTournament(ADMIN, id, 'approve', '', ALL);
    expect((await server.adminPublishTournament(ADMIN, id)).status).toBe('published');
    expect((await server.getOrgTournament(ANAND, id)).stage).toBe('in_preparation');
    expect((await server.publishedTournaments()).find((p) => p.id === id)?.orgName).toBe('Mera Maidaan');
  });

  it('a quotation can’t be sent before review, and MM can mark a paper agreement received', async () => {
    const { server } = await setup();
    const t = await individualDraft(server);
    await server.setTournamentVenues(NEW, t.id, [{ venueId: 'ven_mm_rsc', primary: true }]);
    await server.submitTournament(NEW, t.id);
    const r = (await server.getOrgTournament(NEW, t.id)).requests.find((x) => x.kind === 'mm_managed')!;
    expect(await fails(server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'quotation_sent', quote: { amount: 20000, note: '' } }))).toBe('INVALID_STATUS');
    await server.adminReviewTournament(ADMIN, t.id, 'start_review');
    await server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'quotation_sent', quote: { amount: 20000, note: '', scope: 'Full event', validUntil: '2026-12-31' } });
    expect(await fails(server.adminMarkAgreement(ADMIN, r.id))).toBe('INVALID_STATUS');
    await server.respondToServiceRequest(NEW, r.id, 'accept');
    expect((await server.adminMarkAgreement(ADMIN, r.id)).agreementSignedAt).toBeTruthy();
    expect((await server.getOrgTournament(NEW, t.id)).stage).toBe('confirmed');
  });

  it('a rejected request can be edited and resubmitted', async () => {
    const { server, byName } = await setup();
    const id = byName('Parish Hall Doubles Night').id;
    let t = await server.getOrgTournament(ANAND, id);
    expect(t.status).toBe('changes_required');
    expect(t.reviewNote).toMatch(/permission letter is missing/);
    // Move to a suggested venue (MM-listed, so no letter needed) and resubmit.
    await server.setTournamentVenues(ANAND, id, [{ venueId: 'ven_mm_ghss', primary: true }]);
    t = await server.submitTournament(ANAND, id);
    expect(t.status).toBe('submitted');
    expect(t.stage).toBe('submitted');
    expect(t.reviewNote).toBeNull();
  });

  it('drafts round-trip, venues included', async () => {
    const { server } = await setup();
    const t = await individualDraft(server);
    const v = await server.quickVenue(
      NEW,
      { name: 'Sacred Heart School court', address: 'Thevara, Kochi', pin: '682013', location: null, permission: 'booking', letter: null },
      'badminton',
    );
    expect(v).toMatchObject({ ownerType: 'individual', status: 'pending', address: { city: 'Kochi', district: 'Ernakulam' } });
    await server.setTournamentVenues(NEW, t.id, [{ venueId: v.id, primary: true }]);
    const saved = await server.saveTournament(NEW, t.id, { basics: { ...t.basics, category: 'Women' }, prizes: { ...t.prizes, winner: 8000, runnerUp: 4000 } }, 2);
    const back = await server.getOrgTournament(NEW, t.id);
    expect(back.basics.category).toBe('Women');
    expect(back.prizes).toMatchObject({ winner: 8000, runnerUp: 4000 });
    expect(back.venues.map((x: VenueSnapshot) => x.name)).toEqual(['Sacred Heart School court']);
    expect(back.lastStep).toBe(saved.lastStep);
    // Saved venues come first on step 1, then suggested ones by distance.
    const cards = await server.suggestedVenues(NEW, 'badminton');
    expect(cards[0]).toMatchObject({ name: 'Sacred Heart School court', saved: true });
    expect(cards.slice(1).every((c) => !c.saved)).toBe(true);
    const kms = cards.slice(1).map((c) => c.km ?? 0);
    expect(kms).toEqual([...kms].sort((a, b) => a - b));
  });
});

describe('organiser type · organisations', () => {
  it('registration with missing required documents is refused', async () => {
    const { server } = await setup();
    const e = await error(server.registerOrganisation(NEW, club(), [{ kind: 'registration', file: pdf('reg') }]));
    expect(e?.code).toBe('VALIDATION');
    expect(e?.message).toBe('Upload the authorisation letter to continue');
    // A school doesn't need the registration certificate; the authorisation letter is always required.
    const school = await server.registerOrganisation(NEW, club({ name: 'St. Albert’s HSS', type: 'school', registrationNumber: '' }), [
      { kind: 'authorisation', file: pdf('auth') },
    ]);
    expect(school.status).toBe('submitted');
    expect(school.checks.map((c) => [c.check, c.status])).toEqual([
      ['organisation', 'pending'],
      ['representative', 'pending'],
    ]);
    expect(school.representative).toMatchObject({ name: 'Divya Raj', self: true });
  });

  it('an organisation in review can submit but not publish', async () => {
    const { server } = await setup();
    const o = await server.registerOrganisation(NEW, club(), [
      { kind: 'registration', file: pdf('reg') },
      { kind: 'authorisation', file: pdf('auth') },
    ]);
    const t = await server.createTournament(NEW, o.id, { sport: 'badminton', name: 'Vyttila Shuttle Open' });
    await server.setTournamentVenues(NEW, t.id, [{ venueId: 'ven_mm_rsc', primary: true }]);
    expect((await server.submitTournament(NEW, t.id)).status).toBe('submitted');
    // MM approves the tournament, but the organisation's own checks are still open: publishing stays locked.
    const approved = await server.adminReviewTournament(ADMIN, t.id, 'approve', '', ALL);
    expect(approved.status).toBe('approved');
    expect((await server.getOrgTournament(NEW, t.id)).canPublish).toBe(false);
    expect(await fails(server.publishTournament(NEW, t.id))).toBe('ORG_NOT_VERIFIED');
    // Each check is reviewed separately; one verified check is not enough.
    const [orgCheck, repCheck] = (await server.adminQueue(ADMIN)).checks.filter((c) => c.orgId === o.id);
    await server.adminReviewCheck(ADMIN, orgCheck!.id, 'verify');
    expect(await fails(server.publishTournament(NEW, t.id))).toBe('ORG_NOT_VERIFIED');
    await server.adminReviewCheck(ADMIN, repCheck!.id, 'verify');
    const ready = await server.getOrgTournament(NEW, t.id);
    expect(ready.checks.map((c) => c.status)).toEqual(['ok', 'ok']);
    expect(ready.canPublish).toBe(true);
    expect((await server.publishTournament(NEW, t.id)).status).toBe('published');
  });

  it('MM Supported needs at least one service; Organisation Managed may add optional ones', () => {
    const d = defaultDraft('badminton', TODAY, { name: 'x', phone: '9847011111', email: '' });
    expect(managementIssues({ ...d.management, model: 'supported', services: [] }, d.schedule.startDate, TODAY).services).toBeTruthy();
    const svc = { serviceId: 'referees', quantity: 1, dates: [d.schedule.startDate], location: '', time: '', notes: '' };
    expect(managementIssues({ ...d.management, model: 'supported', services: [svc] }, d.schedule.startDate, TODAY)).toEqual({});
    expect(managementIssues({ ...d.management, model: 'organisation', services: [svc] }, d.schedule.startDate, TODAY)).toEqual({});
  });

  it('the seeded club has both checks verified and an MM Supported tournament in review', async () => {
    const { server } = await setup();
    const [ksc] = await server.myOrganisations(RAHUL);
    expect(ksc!.status).toBe('verified');
    const [t] = await server.listOrgTournaments(RAHUL);
    const v = await server.getOrgTournament(RAHUL, t!.id);
    expect(v.status).toBe('under_review');
    expect(v.management.model).toBe('supported');
    expect(v.requests.map((r) => r.serviceId).sort()).toEqual(['fixtures', 'live_scoring', 'referees']);
    expect(v.checks.map((c) => c.status)).toEqual(['wait', 'wait']);
  });
});

describe('organiser type · step 1 and lookups', () => {
  it('the Step 1 defaults pass validation once the visible fields are filled', () => {
    const d = defaultDraft('badminton', TODAY, { name: 'Anand Krishnan', phone: '9447055120', email: '' });
    const issues = tournamentIssues(d, TODAY);
    // Only the name and the venue are missing.
    expect(Object.keys(issues).sort()).toEqual(['basics', 'venue']);
    expect(Object.keys(issues.basics!)).toEqual(['name']);
    const venue: VenueSnapshot = {
      venueId: 'v1',
      name: 'Hill Palace Indoor Court',
      type: 'indoor',
      ownership: 'external',
      address: { line: 'Hill Palace Rd', city: 'Thrippunithura', district: 'Ernakulam', state: 'Kerala', pin: '682301' },
      location: { lat: 9.95, lng: 76.36 },
      sports: ['badminton'],
      facilities: [],
      capacity: null,
      status: 'verified',
      authorisation: { kind: 'booking', reference: 'Booked through Mera Maidaan', validUntil: null },
      primary: true,
      snapshotAt: '',
    };
    const filled = { ...d, basics: { ...d.basics, name: 'Thrippunithura Open Shuttle Cup' }, venues: [venue] };
    expect(issueCount(tournamentIssues(filled, TODAY))).toBe(0);
    // Registration closes 4 days before the start, and must close before it.
    expect(d.schedule.regClose).toBe('2027-01-23');
    const late = { ...filled, schedule: { ...filled.schedule, regClose: filled.schedule.startDate } };
    expect(tournamentIssues(late, TODAY).schedule?.regClose).toBeTruthy();
  });

  it('looks up the town and district from a Kerala PIN', () => {
    expect(pinLookup('682030')).toEqual({ city: 'Kochi', district: 'Ernakulam' });
    expect(pinLookup('682301')).toEqual({ city: 'Thrippunithura', district: 'Ernakulam' });
    expect(pinLookup('695001')).toEqual({ city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' });
    expect(pinLookup('673121')).toEqual({ city: 'Kalpetta', district: 'Wayanad' });
    expect(pinLookup('686 001')).toEqual({ city: 'Kottayam', district: 'Kottayam' });
    expect(pinLookup('560001')).toBeNull(); // Bengaluru: not Kerala
    expect(pinLookup('68203')).toBeNull();
  });
});
