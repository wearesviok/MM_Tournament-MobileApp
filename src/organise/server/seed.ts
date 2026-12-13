import { REVIEW_CHECKLIST } from '../config';
import { addDays, suggestedSchedule, ymd } from '../rules';
import type { FileRef, OrganisationInput, StepPatch, VenueInput } from '../types';
import type { Ctx, OrganiseServer } from './server';

const ARUN: Ctx = { userId: 'MM-482913', name: 'Arun Thomas' };
const MEERA: Ctx = { userId: 'MM-204876', name: 'Meera Nair' };
const ADMIN: Ctx = { userId: 'MM-ADMIN-01', name: 'Mera Maidaan', admin: true };
const pdf = (name: string): FileRef => ({ uri: `seed://${name}.pdf`, name: `${name}.pdf`, mimeType: 'application/pdf', sizeBytes: 182_000 });
const ALL_TICKED = Object.fromEntries(REVIEW_CHECKLIST.map((c) => [c.id, true]));

const KCC: OrganisationInput = {
  name: 'Kakkanad Cricket Club',
  type: 'club',
  logo: null,
  sports: ['cricket', 'football', 'volleyball', 'pickleball'],
  registrationNumber: 'EKM/SR/412/2016',
  address: { line: 'Club House, Seaport–Airport Road', city: 'Kakkanad', district: 'Ernakulam', state: 'Kerala', pin: '682030' },
  phone: '9847012345',
  email: 'secretary@kakkanadcc.in',
  website: 'kakkanadcc.in',
  representative: { name: 'Arun Thomas', designation: 'Secretary', idType: 'Aadhaar', idNumber: 'XXXX-XXXX-4821' },
};

const venue = (v: Partial<VenueInput> & Pick<VenueInput, 'name' | 'type' | 'ownership' | 'sports' | 'authorisation'>, city: string, lat: number, lng: number): VenueInput => ({
  address: { line: `${v.name}, ${city}`, city, district: 'Ernakulam', state: 'Kerala', pin: '682030' },
  location: { lat, lng },
  photos: [],
  facilities: ['Floodlights', 'Changing rooms', 'Drinking water', 'Parking'],
  capacity: 400,
  contactName: 'Ground manager',
  contactPhone: '9846098460',
  ...v,
});

/** Fills every wizard step with valid content (start `days` from today). */
function filled(name: string, sport: string, today: string, startIn: number, extra: StepPatch = {}): StepPatch {
  const s = suggestedSchedule(addDays(today, startIn), today, 2);
  return {
    basics: {
      name,
      sport,
      category: 'Open',
      poster: null,
      description: `${name} is an open tournament for clubs and teams across Ernakulam, run by Kakkanad Cricket Club with verified officials.`,
      objectives: 'Give local teams regular competitive matches.',
      contactName: 'Arun Thomas',
      contactPhone: '9847012345',
      contactEmail: 'secretary@kakkanadcc.in',
    },
    schedule: { ...s, matchNotes: 'Matches from 7 AM; reporting 30 minutes before.' },
    prizes: {
      winner: 25000,
      runnerUp: 12000,
      mvp: 'Player of the tournament',
      bestPlayer: '',
      others: '',
      paymentInstructions: 'Pay by UPI to kcc@upi and share the reference with the organiser.',
      rules: 'Standard rules of the sport apply. The umpires’ and referees’ decisions are final.',
      terms: '',
      cancellationPolicy: 'If the event is cancelled by the club, entry fees are refunded in full.',
      refundPolicy: 'Full refund until registration closes; no refund after.',
    },
    ...extra,
  };
}

/** Demo data: one verified club (Arun is owner), one academy waiting for review, and tournaments in every state. */
export async function seedOrganise(server: OrganiseServer) {
  const today = ymd(new Date(server.store.clock.now()));

  // Kakkanad Cricket Club: verified.
  const kcc = await server.saveOrganisation(ARUN, KCC);
  await server.addOrgDocument(ARUN, kcc.id, 'registration', pdf('kcc-registration'));
  await server.addOrgDocument(ARUN, kcc.id, 'authorisation', pdf('kcc-authorisation-letter'));
  await server.addOrgDocument(ARUN, kcc.id, 'id_proof', pdf('arun-aadhaar'));
  await server.submitOrganisation(ARUN, kcc.id);
  await server.adminReviewOrganisation(ADMIN, kcc.id, 'start_review');
  await server.adminReviewOrganisation(ADMIN, kcc.id, 'verify');
  await server.addMember(ARUN, kcc.id, { userId: 'MM-310001', name: 'Jithin Paul', role: 'organiser' });
  await server.addMember(ARUN, kcc.id, { userId: 'MM-310002', name: 'Anjali Menon', role: 'viewer' });

  const home = await server.saveVenue(
    ARUN,
    kcc.id,
    venue(
      {
        name: 'KCC Home Ground',
        type: 'ground',
        ownership: 'organisation',
        sports: ['cricket', 'football'],
        authorisation: { kind: 'owned', reference: '', validUntil: null, document: null },
      },
      'Kakkanad',
      10.0159,
      76.3419,
    ),
  );
  const arena = await server.saveVenue(
    ARUN,
    kcc.id,
    venue(
      {
        name: 'InfoPark Arena Turf',
        type: 'complex',
        ownership: 'external',
        sports: ['football', 'cricket', 'volleyball'],
        authorisation: { kind: 'booking', reference: 'IPA-BK-2291', validUntil: null, document: pdf('infopark-booking') },
      },
      'Kakkanad',
      10.0105,
      76.3638,
    ),
  );
  const court = await server.saveVenue(
    ARUN,
    kcc.id,
    venue(
      {
        name: 'Rajagiri Indoor Courts',
        type: 'indoor',
        ownership: 'external',
        sports: ['pickleball', 'badminton', 'volleyball'],
        capacity: 150,
        authorisation: { kind: 'permission', reference: 'RIC/PERM/77', validUntil: null, document: pdf('rajagiri-permission') },
      },
      'Kalamassery',
      10.0539,
      76.3245,
    ),
  );
  await server.adminReviewVenue(ADMIN, home.id, 'verify');
  await server.adminReviewVenue(ADMIN, arena.id, 'verify');
  // `court` stays pending: MM hasn't verified it yet.

  // 1 · Published, MM Supported, registration open.
  const t10 = await server.createTournament(ARUN, kcc.id, { sport: 'cricket' });
  await server.setTournamentVenues(ARUN, t10.id, [{ venueId: home.id, primary: true }]);
  await server.saveTournament(
    ARUN,
    t10.id,
    filled('KCC Monsoon T10 Cup', 'cricket', today, 12, {
      registration: { ...t10.registration, feeType: 'paid', fee: 2500, feeUnit: 'team' },
      management: {
        model: 'supported',
        responsibilities: { ...t10.management.responsibilities, referees: 'mm', scoring: 'mm' },
        services: [
          { serviceId: 'referees', quantity: 2, dates: [addDays(today, 12), addDays(today, 13)], location: 'KCC Home Ground', time: '07:00', notes: 'Two umpires per day.' },
          { serviceId: 'live_scoring', quantity: 1, dates: [addDays(today, 12)], location: 'KCC Home Ground', time: '', notes: '' },
        ],
        brief: null,
      },
    }),
    7,
  );
  await server.submitTournament(ARUN, t10.id);
  await server.adminReviewTournament(ADMIN, t10.id, 'approve', '', ALL_TICKED);
  await server.publishTournament(ARUN, t10.id);
  for (const r of (await server.getOrgTournament(ARUN, t10.id)).requests) {
    await server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'quotation_sent', quote: { amount: r.serviceId === 'referees' ? 7200 : 2500, note: 'Includes travel.' } });
    await server.respondToServiceRequest(ARUN, r.id, 'accept');
    await server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'confirmed' });
    await server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'assigned', assignee: r.serviceId === 'referees' ? 'KCA panel: Biju K, Sanal P' : 'MM Scoring desk' });
  }

  // 2 · Football draft, saved at step 3 (Venue).
  const fb = await server.createTournament(ARUN, kcc.id, { sport: 'football', name: 'InfoPark Sevens League' });
  await server.setTournamentVenues(ARUN, fb.id, [{ venueId: arena.id, primary: true }]);
  await server.saveTournament(ARUN, fb.id, {}, 2);

  // 3 · Volleyball, MM asked for changes.
  const vb = await server.createTournament(ARUN, kcc.id, { sport: 'volleyball' });
  await server.setTournamentVenues(ARUN, vb.id, [{ venueId: arena.id, primary: true }]);
  await server.saveTournament(ARUN, vb.id, filled('Kakkanad Volleyball Night League', 'volleyball', today, 40, { format: { ...vb.format, type: 'league' } }), 7);
  await server.submitTournament(ARUN, vb.id);
  await server.adminReviewTournament(ADMIN, vb.id, 'request_changes', 'The booking reference covers only one evening. Upload a booking for every match day, then submit again.');

  // 4 · Cricket under review.
  const ur = await server.createTournament(ARUN, kcc.id, { sport: 'cricket' });
  await server.setTournamentVenues(ARUN, ur.id, [
    { venueId: home.id, primary: true },
    { venueId: arena.id, primary: false },
  ]);
  const corp = filled('Corporate Cricket Premier League', 'cricket', today, 50);
  await server.saveTournament(ARUN, ur.id, { ...corp, basics: { ...corp.basics!, category: 'Corporate' } }, 7);
  await server.submitTournament(ARUN, ur.id);
  await server.adminReviewTournament(ADMIN, ur.id, 'start_review');

  // 5 · Pickleball, MM Organised, submitted (quotation pending; never auto-confirmed).
  const pb = await server.createTournament(ARUN, kcc.id, { sport: 'pickleball' });
  await server.setTournamentVenues(ARUN, pb.id, [{ venueId: court.id, primary: true }]);
  await server.saveTournament(
    ARUN,
    pb.id,
    filled('Kochi Pickleball Open', 'pickleball', today, 60, {
      registration: { ...pb.registration, mode: 'individual', teamSize: 2 },
      management: {
        model: 'mm_organised',
        responsibilities: pb.management.responsibilities,
        services: [],
        brief: { scope: 'Run the full event: officials, scoring, trophies, photography and the registration desk.', budget: 150000, notes: 'Doubles and mixed doubles.' },
      },
    }),
    7,
  );
  await server.submitTournament(ARUN, pb.id);

  // ---------- Phase 3–5 demo: entries, a live league, results, media, a complaint and a booked official ----------
  const squad = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => ({ name: `${prefix} Player ${i + 1}`, role: i === 0 ? 'Captain' : '' }));
  const cap = (n: number, name: string): Ctx => ({ userId: `MM-5000${n}`, name });

  // T10 Cup: registration open, two teams in and one waiting for approval.
  const t10Teams = ['Kakkanad Strikers', 'InfoPark XI', 'Vyttila Warriors'];
  for (const [i, team] of t10Teams.entries()) {
    const e = await server.registerEntry(cap(i + 1, `${team} captain`), t10.id, { kind: 'team', name: team, phone: `98470000${10 + i}`, players: squad(team.split(' ')[0]!, 12) });
    if (i < 2) await server.reviewEntry(ARUN, t10.id, e.id, 'approve');
  }

  // Winter Football League: published, five teams, under way today.
  const wfl = await server.createTournament(ARUN, kcc.id, { sport: 'football' });
  await server.setTournamentVenues(ARUN, wfl.id, [
    { venueId: home.id, primary: true },
    { venueId: arena.id, primary: false },
  ]);
  const wflDraft = filled('KCC Winter Football League', 'football', today, 12, { format: { ...wfl.format, type: 'round_robin', rounds: 1, minTeams: 4, maxTeams: 6 } });
  await server.saveTournament(ARUN, wfl.id, { ...wflDraft, basics: { ...wflDraft.basics!, category: 'Club' } }, 7);
  await server.submitTournament(ARUN, wfl.id);
  await server.adminReviewTournament(ADMIN, wfl.id, 'approve', '', ALL_TICKED);
  await server.publishTournament(ARUN, wfl.id);
  const fbTeams = ['Thrikkakara FC', 'Edachira United', 'Kakkanad Rovers', 'Chittethukara City', 'Seaport Sevens'];
  for (const [i, team] of fbTeams.entries()) {
    const e = await server.registerEntry(cap(i + 4, `${team} captain`), wfl.id, { kind: 'team', name: team, phone: `98460000${10 + i}`, players: squad(team.split(' ')[0]!, 10) });
    await server.reviewEntry(ARUN, wfl.id, e.id, 'approve');
    await server.markEntryPaid(ARUN, wfl.id, e.id, i !== 4);
  }
  // Demo only: move the dates so the league is live today (the real flow can't schedule in the past).
  const live = server.store.data.tournaments[wfl.id]!;
  live.schedule = {
    ...live.schedule,
    startDate: addDays(today, -1),
    endDate: addDays(today, 1),
    regOpen: addDays(today, -30),
    regClose: addDays(today, -6),
    teamConfirm: addDays(today, -4),
    squadDeadline: addDays(today, -3),
    fixturesDate: addDays(today, -2),
  };
  const fixtures = await server.generateFixtures(ARUN, wfl.id);
  const results: [number, number, string][] = [
    [3, 1, 'Late double from the captain sealed it.'],
    [2, 2, 'Equaliser in the last minute.'],
    [0, 1, 'A tight game settled by a header.'],
    [4, 2, 'End-to-end match under the floodlights.'],
  ];
  for (const [i, [h, a, summary]] of results.entries())
    await server.recordResult(ARUN, wfl.id, fixtures[i]!.id, { score: { home: h, away: a }, winnerId: null, summary, confirm: true });
  await server.recordResult(ARUN, wfl.id, fixtures[4]!.id, { score: { home: 1, away: 0 }, winnerId: null, summary: 'Awaiting the referee’s report.', confirm: false });
  await server.updateLiveScore(ARUN, wfl.id, fixtures[5]!.id, { home: '1', away: '1', note: '2nd half · 12′' });
  await server.updateMatch(ARUN, wfl.id, fixtures[5]!.id, { referee: 'Reshma Nair', scorer: 'Anu Joseph' });
  await server.postAnnouncement(ARUN, wfl.id, 'Day 2 kicks off at 7 AM. Teams report 30 minutes early with ID cards.');
  await server.addMedia(ARUN, wfl.id, { kind: 'highlight', title: 'Day 1 highlights', url: 'https://www.youtube.com/watch?v=mmdemo01', matchId: fixtures[0]!.id });
  await server.addMedia(ADMIN, wfl.id, { kind: 'stream', title: 'Live: M06 from KCC Home Ground', url: 'https://www.youtube.com/live/mmdemo02', matchId: fixtures[5]!.id });
  await server.fileComplaint(cap(5, 'Edachira United captain'), wfl.id, {
    subject: 'Ineligible player',
    text: 'Thrikkakara FC fielded a player who is not on their submitted squad list in M01.',
    matchId: fixtures[0]!.id,
  });
  await server.bookOfficial(ARUN, wfl.id, 'off-faisal', fixtures[6]!.id);

  // Edappally Badminton Academy: Meera's, waiting for MM.
  const eba = await server.saveOrganisation(MEERA, {
    ...KCC,
    name: 'Edappally Badminton Academy',
    type: 'academy',
    sports: ['badminton'],
    registrationNumber: 'KSSC/ACAD/0921',
    address: { line: 'Near Lulu Mall, NH 66', city: 'Edappally', district: 'Ernakulam', state: 'Kerala', pin: '682024' },
    phone: '9895011223',
    email: 'hello@edappallybadminton.in',
    website: '',
    representative: { name: 'Meera Nair', designation: 'Head coach', idType: 'PAN', idNumber: 'ABCPN1234K' },
  });
  await server.addOrgDocument(MEERA, eba.id, 'authorisation', pdf('eba-authorisation'));
  await server.addOrgDocument(MEERA, eba.id, 'id_proof', pdf('meera-pan'));
  await server.submitOrganisation(MEERA, eba.id);
}
