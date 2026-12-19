import { isMadePoster, makePoster, posterDates, posterSvg } from '@/organise/poster';
import { defaultDraft, ymd } from '@/organise/rules';
import { OrganiseError } from '@/organise/server/errors';
import { seedOrganise } from './fixtures/seedOrganise';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import type { FileRef, OrganisationInput } from '@/organise/types';
import {
  cardErrors,
  cardStatus,
  draftOf,
  EMPTY_MANUAL,
  feeHint,
  firstIncomplete,
  formatHint,
  pressDone,
  pressNext,
  sectionsLine,
  suggestedFormat,
  withFee,
  type CardId,
  type Step1State,
} from '@/screens/organise/wizardModel';

const TODAY = ymd(new Date(2026, 11, 13));
const NEW: Ctx = { userId: 'MM_700001', name: 'Divya Raj' };
const face: FileRef = { uri: 'test://face.jpg', name: 'face.jpg', mimeType: 'image/jpeg', sizeBytes: 60_000 };
const pdf = (name: string): FileRef => ({ uri: `test://${name}`, name: `${name}.pdf`, mimeType: 'application/pdf', sizeBytes: 90_000 });
const png: FileRef = { uri: 'test://my-poster.png', name: 'my-poster.png', mimeType: 'image/png', sizeBytes: 300_000 };
const error = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: OrganiseError) => e,
  );

/** A step-1 state where every required card is valid: named, dated, a venue picked, fee typed. */
function filled(over: Partial<Step1State> = {}): Step1State {
  const d = draftOf(defaultDraft('badminton', TODAY, { name: 'Divya Raj', phone: '9847001234', email: '' }));
  return {
    d: { ...d, basics: { ...d.basics, name: 'Kochi Open Shuttle Cup' } },
    today: TODAY,
    choice: { id: 'ven_mm_rsc', name: 'Regional Sports Centre' },
    manualOn: false,
    manual: EMPTY_MANUAL,
    feeText: '500',
    ...over,
  };
}

describe('step 1 · accordion', () => {
  it('Done marks the card complete and opens the next incomplete card', () => {
    const errs = cardErrors(filled());
    const one = pressDone('basic', [], errs);
    expect(one).toEqual({ ok: true, done: ['basic'], open: 'when' });
    expect(cardStatus('basic', one.done, [], errs)).toBe('done');
    // Skipping round: Done on Teams with When still open goes back to When.
    const two = pressDone('teams', one.done, errs);
    expect(two.open).toBe('when');
    const three = pressDone('when', two.done, errs);
    expect(three.open).toBeNull();
    expect(sectionsLine(three.done, errs)).toBe('All 3 sections done · ready for Management');
    expect(sectionsLine(one.done, errs)).toBe('1 of 3 sections done');
  });

  it('Done with errors keeps the card open and marks it Fix', () => {
    const errs = cardErrors(filled({ d: { ...filled().d, basics: { ...filled().d.basics, name: '' } } }));
    const r = pressDone('basic', [], errs);
    expect(r).toEqual({ ok: false, done: [], open: 'basic' });
    expect(errs.basic['basics.name']).toBeTruthy();
    expect(cardStatus('basic', [], ['basic'], errs)).toBe('fix');
  });

  it('Next with Teams & registration missing opens it, marked Fix', () => {
    const st = filled({ feeText: '' });
    const errs = cardErrors(st);
    expect(errs.teams['registration.fee']).toBe('Enter the entry fee · 0 if it is free');
    const done: CardId[] = ['basic', 'when'];
    const r = pressNext(done, errs);
    expect(r).toEqual({ ok: false, fix: ['teams'], open: 'teams' });
    expect(cardStatus('teams', done, ['teams'], errs)).toBe('fix');
    // Not pressed Done yet is incomplete too, even when valid.
    expect(pressNext(['basic', 'when'], cardErrors(filled()))).toMatchObject({ ok: false, open: 'teams' });
    expect(pressNext(['basic', 'when', 'teams'], cardErrors(filled()))).toEqual({ ok: true });
    // More options is optional: untouched it never blocks; with an error it does.
    expect(cardStatus('more', [], [], cardErrors(filled()))).toBe('optional');
  });

  it('a reopened draft opens its first incomplete card', () => {
    const errs = cardErrors(filled());
    expect(firstIncomplete([], errs)).toBe('basic');
    expect(firstIncomplete(['basic'], errs)).toBe('when');
    expect(firstIncomplete(['basic', 'when'], errs)).toBe('teams');
    expect(firstIncomplete(['basic', 'when', 'teams'], errs)).toBeNull();
    // A card saved as done that no longer validates counts as incomplete.
    const noVenue = cardErrors(filled({ choice: null }));
    expect(firstIncomplete(['basic', 'when', 'teams'], noVenue)).toBe('when');
    expect(noVenue.when.venue).toBe('Choose a venue or enter one');
  });

  it('the format hint follows the selection, and the suggestion follows max teams', () => {
    expect(formatHint('league')).toBe('Everyone plays everyone; most points wins. Best for up to 8 teams.');
    expect(formatHint('knockout')).toBe('Lose once and you are out. Quick, good for 16–64 teams.');
    expect(formatHint('round_robin')).toBe('Everyone plays everyone once in each group. Fair, but needs more time.');
    expect(formatHint('group_knockout')).toBe('Small groups first, then the top teams play knockouts.');
    expect(suggestedFormat('cricket', 8)).toBe('league');
    expect(suggestedFormat('cricket', 10)).toBe('knockout');
    // Badminton has no league here: round robin for small draws.
    expect(suggestedFormat('badminton', 6)).toBe('round_robin');
    expect(suggestedFormat('badminton', 32)).toBe('knockout');
  });

  it('total-fee maths', () => {
    expect(feeHint(16, '500')).toBe('Up to ₹8,000 if all 16 teams join.');
    expect(feeHint(64, '1250')).toBe('Up to ₹80,000 if all 64 teams join.');
    expect(feeHint(16, '0')).toBeNull();
    expect(feeHint(16, '')).toBeNull();
    const paid = withFee(filled().d, '500');
    expect(paid.registration).toMatchObject({ fee: 500, feeType: 'paid' });
    expect(paid.prizes.paymentInstructions).toBe('Entry fees are collected through Mera Maidaan and paid to you after the tournament.');
    expect(withFee(paid, '0').registration).toMatchObject({ fee: 0, feeType: 'free' });
    // 0 is allowed.
    expect(cardErrors(filled({ feeText: '0' })).teams).toEqual({});
  });

  it('registration closing on or after the start is blocked', () => {
    const st = filled();
    const late = { ...st.d, schedule: { ...st.d.schedule, regClose: st.d.schedule.startDate } };
    const errs = cardErrors({ ...st, d: late });
    expect(errs.teams['schedule.regClose']).toBe('Registration must close before the tournament starts');
    expect(pressDone('teams', [], errs).ok).toBe(false);
  });

  it('a venue entered by hand needs the permission letter when that is the permission', () => {
    const manual = { ...EMPTY_MANUAL, name: 'St. Mary’s Parish Hall', address: 'Church Road, Kochi 682011', permission: 'permission' as const };
    const st = filled({ choice: null, manualOn: true, manual });
    expect(cardErrors(st).when).toEqual({ 'venue.letter': 'Upload the permission letter' });
    expect(cardErrors({ ...st, manual: { ...manual, letter: pdf('letter') } }).when).toEqual({});
    expect(cardErrors({ ...st, manual: { ...manual, permission: 'owned' } }).when).toEqual({});
    expect(cardErrors({ ...st, manual: { ...manual, name: '' } }).when['venue.name']).toBe('Enter the venue name');
  });
});

async function setup() {
  const server = createOrganiseServer({ store: createStore({ now: () => new Date(2026, 11, 13, 10).getTime() }) });
  await seedOrganise(server);
  return server;
}
const club = (): OrganisationInput => ({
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
});

describe('step 1 · server', () => {
  it('AI poster: create, regenerate, edit text, remove; an upload replaces it', async () => {
    const server = await setup();
    const o = await server.registerOrganisation(NEW, club(), [
      { kind: 'registration', file: pdf('reg') },
      { kind: 'authorisation', file: pdf('auth') },
    ]);
    const t = await server.createTournament(NEW, o.id, { sport: 'badminton', name: 'Kochi Open Shuttle Cup' });
    const input = { name: 'Kochi Open Shuttle Cup', sport: 'badminton', startDate: '2027-03-12', endDate: '2027-03-14', venue: 'Regional Sports Centre', variant: 0 };
    const first = await server.generatePoster(NEW, input);
    expect(first.mimeType).toBe('image/svg+xml');
    expect(isMadePoster(first)).toBe(true);
    expect(decodeURIComponent(first.uri)).toContain('>KOCHI OPEN<');
    expect(decodeURIComponent(first.uri)).toContain('>SHUTTLE CUP<');
    expect(decodeURIComponent(first.uri)).toContain('12–14 Mar 2027 · Regional Sports Centre');
    let saved = await server.saveTournament(NEW, t.id, { basics: { ...t.basics, poster: first, posterSource: 'ai' } });
    expect(saved.basics).toMatchObject({ posterSource: 'ai', poster: { uri: first.uri } });

    const again = await server.generatePoster(NEW, { ...input, variant: 1 });
    expect(again.uri).not.toBe(first.uri);
    const text = { title: 'Shuttle Cup 2027', tagline: 'Doubles · Kochi' };
    const edited = await server.generatePoster(NEW, { ...input, variant: 1, text });
    expect(decodeURIComponent(edited.uri)).toContain('>2027<');
    saved = await server.saveTournament(NEW, t.id, { basics: { ...saved.basics, poster: edited, posterSource: 'ai', posterText: text } });
    expect(saved.basics.posterText).toEqual(text);

    saved = await server.saveTournament(NEW, t.id, { basics: { ...saved.basics, poster: null, posterSource: null, posterText: null } });
    expect(saved.basics).toMatchObject({ poster: null, posterSource: null, posterText: null });

    saved = await server.saveTournament(NEW, t.id, { basics: { ...saved.basics, poster: png, posterSource: 'upload' } });
    expect(saved.basics).toMatchObject({ posterSource: 'upload', poster: { name: 'my-poster.png' } });
    // Claiming an upload is "ai" doesn't make it so; and a hand-made SVG is refused.
    saved = await server.saveTournament(NEW, t.id, { basics: { ...saved.basics, poster: { ...png, uri: 'test://other.png' }, posterSource: 'ai' } });
    expect(saved.basics.posterSource).toBe('upload');
    const fake: FileRef = { uri: `data:image/svg+xml,${encodeURIComponent('<svg onload="x()"></svg>')}`, name: 'x.svg', mimeType: 'image/svg+xml', sizeBytes: 30 };
    expect((await error(server.saveTournament(NEW, t.id, { basics: { ...saved.basics, poster: fake, posterSource: 'ai' } })))?.code).toBe('VALIDATION');
  });

  it('poster text and dates', () => {
    expect(posterDates('2027-03-30', '2027-04-02')).toBe('30 Mar – 2 Apr 2027');
    expect(posterDates('2027-03-12', '2027-03-12')).toBe('12 Mar 2027');
    const svg = posterSvg({ name: 'Fish & <Chips> Cup', sport: 'cricket', startDate: '2027-01-02', endDate: '2027-01-03', venue: '', variant: 3 });
    expect(svg).toContain('>&lt;CHIPS&gt; CUP<');
    expect(isMadePoster(makePoster({ name: '', sport: 'cricket', startDate: '2027-01-02', endDate: '2027-01-02', venue: '', variant: 2 }))).toBe(true);
  });

  it('a venue entered by hand with "Permission letter" needs the letter', async () => {
    const server = await setup();
    await server.saveIndividualProfile(NEW, {
      name: 'Divya Raj',
      photo: face,
      email: 'divya@example.in',
      address: 'Kadavanthra, Kochi',
      district: 'Ernakulam',
      localBody: 'Kochi Corporation',
      phone: '9400012345',
    });
    const venue = { name: 'St. Mary’s Parish Hall', address: 'Church Road, Kochi', pin: '682011', location: null, permission: 'permission' as const, letter: null };
    const e = await error(server.quickVenue(NEW, venue, 'badminton'));
    expect(e?.code).toBe('VALIDATION');
    expect(e?.message).toBe('Upload the permission letter.');
    expect((await server.quickVenue(NEW, { ...venue, letter: pdf('letter') }, 'badminton')).status).toBe('pending');
  });

  it('"free on your dates" leaves out venues another tournament uses then', async () => {
    const server = await setup();
    const o = await server.registerOrganisation(NEW, club(), [
      { kind: 'registration', file: pdf('reg') },
      { kind: 'authorisation', file: pdf('auth') },
    ]);
    const t = await server.createTournament(NEW, o.id, { sport: 'badminton', name: 'Vyttila Shuttle Open' });
    await server.setTournamentVenues(NEW, t.id, [{ venueId: 'ven_mm_rsc', primary: true }]);
    const { startDate, endDate } = t.schedule;
    const before = await server.suggestedVenues(NEW, 'badminton', o.id, { start: startDate, end: endDate });
    expect(before.some((v) => v.id === 'ven_mm_rsc')).toBe(true);
    // Submitted (and later approved or published) tournaments hold their venue on their dates.
    await server.submitTournament(NEW, t.id);
    const busy = await server.suggestedVenues(NEW, 'badminton', o.id, { start: startDate, end: endDate });
    expect(busy.some((v) => v.id === 'ven_mm_rsc')).toBe(false);
    // The tournament itself still sees its own venue; other dates are free.
    expect((await server.suggestedVenues(NEW, 'badminton', o.id, { start: startDate, end: endDate, exceptId: t.id })).some((v) => v.id === 'ven_mm_rsc')).toBe(true);
    expect((await server.suggestedVenues(NEW, 'badminton', o.id, { start: '2027-11-01', end: '2027-11-02' })).some((v) => v.id === 'ven_mm_rsc')).toBe(true);
  });

  it('an organisation in review can save a draft (autosave) and move on to step 2', async () => {
    const server = await setup();
    const o = await server.registerOrganisation(NEW, club(), [
      { kind: 'registration', file: pdf('reg') },
      { kind: 'authorisation', file: pdf('auth') },
    ]);
    expect(o.status).not.toBe('verified');
    const t = await server.createTournament(NEW, o.id, { sport: 'badminton' });
    const saved = await server.saveTournament(NEW, t.id, { basics: { ...t.basics, name: 'Vyttila Shuttle Open' } }, 2);
    expect(saved).toMatchObject({ status: 'draft', lastStep: 2, basics: { name: 'Vyttila Shuttle Open' } });
  });
});
