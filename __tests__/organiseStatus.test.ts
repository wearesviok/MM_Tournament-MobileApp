import { REVIEW_CHECKLIST } from '@/organise/config';
import { ymd } from '@/organise/rules';
import { OrganiseError } from '@/organise/server/errors';
import { seedOrganise } from './fixtures/seedOrganise';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import type { FileRef, OrgTournamentView, StatusCheck } from '@/organise/types';
import { fixTarget, managementLine, orgScreenState, publishNote, statusPill } from '@/screens/organise/statusModel';

const ARUN: Ctx = { userId: 'MM-482913', name: 'Arun Thomas' };
const NEW: Ctx = { userId: 'MM-700001', name: 'Divya Raj' };
const ADMIN: Ctx = { userId: 'MM-ADMIN-01', admin: true };
const ALL = Object.fromEntries(REVIEW_CHECKLIST.map((c) => [c.id, true]));
const TODAY = ymd(new Date(2026, 11, 13));
const pdf = (name: string): FileRef => ({ uri: `test://${name}`, name: `${name}.pdf`, mimeType: 'application/pdf', sizeBytes: 90_000 });
const fails = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof OrganiseError ? e.message : String(e)),
  );
const fmt = (d: string) => d;

async function setup() {
  const server = createOrganiseServer({ store: createStore({ now: () => new Date(2026, 11, 13, 10).getTime() }) });
  await seedOrganise(server);
  const list = await server.listOrgTournaments(ARUN);
  const byName = (n: string) => list.find((t) => t.name === n)!;
  return { server, byName };
}

describe('organisation status · checks and publishing', () => {
  it('in review → ready to publish → published; registration opens on publish when it was "On approval"', async () => {
    const { server } = await setup();
    const [kcc] = await server.myOrganisations(ARUN);
    const t = await server.createTournament(ARUN, kcc!.id, { sport: 'badminton', name: 'Kakkanad Winter Smash' });
    await server.setTournamentVenues(ARUN, t.id, [{ venueId: 'ven_mm_rsc', primary: true }]);
    let v = await server.submitTournament(ARUN, t.id);
    // The organisation's own checks are in Profile; the tournament shows its two.
    expect(v.checks.map((c) => [c.label, c.status])).toEqual([
      ['Tournament details', 'wait'],
      // A venue MM already verified, with no services to confirm, passes at once.
      ['Venue & requested services', 'ok'],
    ]);
    expect(v.checks[0]!.note).toMatch(/^In review since /);
    expect(statusPill(v)).toEqual({ label: 'In review', tone: 'amber' });
    expect(orgScreenState(v)).toBe('review');
    expect(v.canPublish).toBe(false);
    expect(publishNote(v, TODAY, fmt)).toEqual({ text: 'Publishing unlocks when both checks pass', profile: false });
    expect(await fails(server.publishTournament(ARUN, t.id))).toBe('Only tournaments approved by Mera Maidaan can be published.');

    v = await server.adminReviewTournament(ADMIN, t.id, 'approve', '', ALL);
    v = await server.getOrgTournament(ARUN, t.id);
    expect(v.checks.every((c) => c.status === 'ok')).toBe(true);
    expect(statusPill(v)).toEqual({ label: 'Ready to publish', tone: 'green' });
    expect(orgScreenState(v)).toBe('ready');
    expect(v.canPublish).toBe(true);
    // "On approval": the opening date is already past, so registration opens the moment it is published.
    expect(publishNote(v, TODAY, fmt).text).toBe('Registration opens as soon as you publish');
    const before = v.schedule.regOpen;
    expect(before <= TODAY).toBe(true);
    const pub = await server.publishTournament(ARUN, t.id);
    expect(pub.status).toBe('published');
    expect(pub.schedule.regOpen).toBe(TODAY);
  });

  it('a failed check shows "Needs changes" and a Fix link to the right place', async () => {
    const { server } = await setup();
    const [kcc] = await server.myOrganisations(ARUN);
    const t = await server.createTournament(ARUN, kcc!.id, { sport: 'badminton', name: 'Kakkanad Winter Smash' });
    await server.setTournamentVenues(ARUN, t.id, [{ venueId: 'ven_mm_rsc', primary: true }]);
    await server.submitTournament(ARUN, t.id);
    const v = await server.adminReviewTournament(ADMIN, t.id, 'request_changes', 'The prize money doesn’t match the poster.');
    const view = await server.getOrgTournament(ARUN, t.id);
    expect(statusPill(view)).toEqual({ label: 'Needs changes', tone: 'red' });
    expect(orgScreenState(view)).toBe('fix');
    const trn = view.checks.find((c) => c.id === 'tournament')!;
    expect(trn).toMatchObject({ status: 'bad', note: 'The prize money doesn’t match the poster.' });
    expect(fixTarget(trn, view)).toEqual({ kind: 'wizard', open: 'basic' });
    expect(v.status).toBe('changes_required');
    const bad = (id: StatusCheck['id']): StatusCheck => ({ id, label: '', status: 'bad', note: '' });
    expect(fixTarget(bad('organisation'), view)).toEqual({ kind: 'organisation', orgId: kcc!.id });
    expect(fixTarget(bad('venue'), view)).toEqual({ kind: 'wizard', step: 2 });
    expect(fixTarget(bad('venue'), { ...view, venues: [{ ...view.venues[0]!, status: 'rejected' }] })).toEqual({ kind: 'wizard', open: 'when' });
    expect(fixTarget({ ...bad('tournament'), status: 'wait' }, view)).toBeNull();
  });

  it('"We run it" also needs the accepted quotation and the signed agreement to publish', async () => {
    const { server, byName } = await setup();
    const id = byName('Kochi Pickleball Open').id;
    let t: OrgTournamentView = await server.getOrgTournament(ARUN, id);
    expect(managementLine(t)).toEqual({ value: 'We run it', line: 'Mera Maidaan is preparing your quotation' });
    if (t.status === 'submitted') await server.adminReviewTournament(ADMIN, id, 'approve', '', ALL);
    const [r] = (await server.getOrgTournament(ARUN, id)).requests;
    await server.adminUpdateServiceRequest(ADMIN, r!.id, { status: 'quotation_sent', quote: { amount: 140000, note: '' } });
    t = await server.getOrgTournament(ARUN, id);
    expect(managementLine(t).line).toBe('Quotation ₹1,40,000 · accept it above');
    expect(t.checks.every((c) => c.status === 'ok')).toBe(true);
    expect(t.canPublish).toBe(false);
    expect(statusPill(t).label).toBe('In review');
    expect(publishNote(t, TODAY, fmt).text).toBe('Publishing unlocks after you accept the quotation and sign the agreement');
    expect(await fails(server.publishTournament(ARUN, id))).toBe('Accept Mera Maidaan’s quotation and sign the agreement first.');
    await server.respondToServiceRequest(ARUN, r!.id, 'accept');
    expect(managementLine(await server.getOrgTournament(ARUN, id)).line).toBe('Quotation accepted · sign the agreement');
    await server.signAgreement(ARUN, r!.id);
    t = await server.getOrgTournament(ARUN, id);
    expect(managementLine(t).line).toBe('Quotation accepted · agreement signed');
    expect(t.canPublish).toBe(true);
    expect(statusPill(t)).toEqual({ label: 'Ready to publish', tone: 'green' });
  });

  it('"You run it, we help" lists the picked services', async () => {
    const { server } = await setup();
    const [kcc] = await server.myOrganisations(ARUN);
    const t = await server.createTournament(ARUN, kcc!.id, { sport: 'badminton', name: 'Kakkanad Winter Smash' });
    expect(managementLine(t)).toEqual({ value: 'You run it', line: 'No Mera Maidaan services' });
    const days = [t.schedule.startDate];
    const svc = (serviceId: string) => ({ serviceId, quantity: 1, dates: days, location: '', time: '', notes: '' });
    const saved = await server.saveTournament(ARUN, t.id, {
      management: { ...t.management, model: 'supported', services: [svc('referees'), svc('live_scoring'), svc('fixtures')] },
    });
    expect(managementLine(saved)).toEqual({ value: 'You run it, we help', line: 'Referees & officials, Live scoring, Fixtures & points table' });
  });

  it('an organisation in review can submit, but never publish', async () => {
    const { server } = await setup();
    const o = await server.registerOrganisation(
      NEW,
      {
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
      },
      [
        { kind: 'registration', file: pdf('reg') },
        { kind: 'authorisation', file: pdf('auth') },
      ],
    );
    const t = await server.createTournament(NEW, o.id, { sport: 'badminton', name: 'Vyttila Shuttle Open' });
    await server.setTournamentVenues(NEW, t.id, [{ venueId: 'ven_mm_rsc', primary: true }]);
    await server.submitTournament(NEW, t.id);
    await server.adminReviewTournament(ADMIN, t.id, 'approve', '', ALL);
    const v = await server.getOrgTournament(NEW, t.id);
    // Both tournament checks pass, but the organisation itself isn't verified yet: locked, pointing to Profile.
    expect(v.checks.every((c) => c.status === 'ok')).toBe(true);
    expect(statusPill(v)).toEqual({ label: 'Approved', tone: 'green' });
    expect(v.canPublish).toBe(false);
    expect(publishNote(v, TODAY, fmt)).toEqual({ text: 'Publishing unlocks after your organisation is verified · see Profile', profile: true });
    expect(await fails(server.publishTournament(NEW, t.id))).not.toBeNull();
  });
});

describe('organisation status · screen state', () => {
  const base = { status: 'submitted', management: { model: 'organisation' }, requests: [], org: { status: 'verified' } } as unknown as OrgTournamentView;
  const check = (id: StatusCheck['id'], status: StatusCheck['status']): StatusCheck => ({ id, label: id, status, note: '' });
  it('any failed check → fix; both approved → ready, or waiting on the organisation; otherwise review', () => {
    expect(orgScreenState({ ...base, checks: [check('tournament', 'wait'), check('venue', 'ok')] })).toBe('review');
    expect(orgScreenState({ ...base, checks: [check('tournament', 'bad'), check('venue', 'bad')] })).toBe('fix');
    expect(orgScreenState({ ...base, status: 'approved', checks: [check('tournament', 'ok'), check('venue', 'ok')] })).toBe('ready');
    expect(orgScreenState({ ...base, status: 'approved', org: { ...base.org, status: 'under_review' }, checks: [check('tournament', 'ok'), check('venue', 'ok')] })).toBe(
      'waiting_org',
    );
    expect(orgScreenState({ ...base, status: 'draft', checks: [check('tournament', 'wait')] })).toBe('draft');
    expect(orgScreenState({ ...base, status: 'published', checks: [] })).toBe('published');
  });
  it('"We run it" waits for the accepted quotation and signed agreement', () => {
    const t = { ...base, status: 'approved', management: { model: 'mm_organised' }, checks: [check('tournament', 'ok'), check('venue', 'ok')] } as unknown as OrgTournamentView;
    expect(orgScreenState({ ...t, requests: [{ kind: 'mm_organised', status: 'quotation_sent', agreementSignedAt: null }] } as unknown as OrgTournamentView)).toBe(
      'waiting_agreement',
    );
    expect(orgScreenState({ ...t, requests: [{ kind: 'mm_organised', status: 'accepted', agreementSignedAt: '2026-12-17' }] } as unknown as OrgTournamentView)).toBe('ready');
  });
});
