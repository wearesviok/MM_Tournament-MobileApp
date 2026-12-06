import { ApiError } from '@/api/errors';
import {
  haversineKm,
  isClosed,
  SlotTakenError,
  spotsLeft,
  type CompletedEntry,
  type CompletedPage,
  type JoinTournament,
  type JoinTournamentItem,
  type LatLng,
  type ListParams,
  type ListResult,
  type MyTeam,
  type Partner,
  type PaymentOrder,
  type PaymentOutcome,
  type PaymentProof,
  type Quote,
  type RegisterInput,
  type RegisterResult,
  type Registration,
  type UpcomingEntry,
  type EntryMode,
} from './tournaments.model';

/** Join-a-tournament service, mock mode (EXPO_PUBLIC_USE_MOCKS=1): typed in-memory data with fake latency. */

const DAY = 86400000;
const iso = (days: number) => {
  const d = new Date(Date.now() + days * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const closes = (days: number, hours = 0) => new Date(Date.now() + days * DAY + hours * 3600000).toISOString();
const RULES = {
  cricket: ['Teams must report 30 minutes before their first match.', 'Tennis-ball cricket, 10 overs a side; max 2 overs per bowler.', 'Umpire decisions are final.', 'Players must carry a government photo ID.'],
  football: ['5-a-side with rolling substitutions.', 'Turf shoes only; no metal studs.', '2 × 15 minute halves; knockout ties go to penalties.', 'Two yellow cards = suspension for the next match.'],
  racket: ['Best of 3 games to 21 (rally scoring).', 'BWF-approved shuttles provided by the organiser.', 'Players must report 20 minutes before their slot.', 'Non-marking shoes only.'],
  general: ['Report 30 minutes before start.', 'Organiser decisions are final.', 'Carry a government photo ID.'],
};
const P = (...pairs: [string, string][]) => pairs.map(([initials, color]) => ({ initials, color }));

let DB: JoinTournament[] = [
  {
    id: 'kpl-t10', name: 'Kakkanad Premier League T10', sport: 'cricket', organiser: { name: 'Maidaan Sports Club', verified: true },
    startDate: iso(1), endDate: iso(2), startTime: '07:00', reportMinutesBefore: 30,
    venue: { name: 'Maidaan Turf', area: 'Kakkanad', lat: 10.0125, lng: 76.3512 }, format: 'T10 · Knockout', entryMode: 'team',
    squadMin: 8, squadMax: 11, fee: 2500, feeUnit: 'team', slotsTotal: 16, slotsFilled: 11, prizePool: 50000, prizeSplit: [25000, 15000, 10000],
    level: 'Open', registrationClosesAt: closes(2, 14), featured: true, rules: RULES.cricket,
    registeredPreview: P(['KS', '#071B49'], ['IX', '#0A2A8F'], ['TR', '#5A6688'], ['EB', '#0A1A4A']),
  },
  {
    id: 'shuttle-hub-open', name: 'Shuttle Hub Open', sport: 'badminton', organiser: { name: 'Shuttle Hub', verified: true },
    startDate: iso(8), startTime: '08:00', reportMinutesBefore: 30, venue: { name: 'Shuttle Hub', area: 'Kakkanad', lat: 10.023, lng: 76.33 },
    format: 'Singles & Doubles', entryMode: 'both', squadMin: 1, squadMax: 2, fee: 500, feeUnit: 'player', slotsTotal: 48, slotsFilled: 31,
    prizePool: 20000, prizeSplit: [10000, 6000, 4000], level: 'All levels', registrationClosesAt: closes(6), featured: false, rules: RULES.racket,
    registeredPreview: P(['AM', '#071B49'], ['RK', '#0A2A8F'], ['SN', '#5A6688']),
  },
  {
    id: 'tr-infopark-5s', name: 'InfoPark Corporate 5s', sport: 'football', organiser: { name: 'InfoPark Sports Council', verified: true },
    startDate: iso(6), startTime: '18:30', reportMinutesBefore: 30, venue: { name: 'InfoPark Arena Turf', area: 'Kakkanad', lat: 10.0105, lng: 76.364 },
    format: '5-a-side · League + KO', entryMode: 'team', squadMin: 5, squadMax: 8, fee: 3000, feeUnit: 'team', slotsTotal: 12, slotsFilled: 10,
    prizePool: 30000, prizeSplit: [15000, 10000, 5000], level: 'Intermediate+', registrationClosesAt: closes(4), featured: true, rules: RULES.football,
    registeredPreview: P(['UST', '#071B49'], ['TCS', '#0A2A8F'], ['IBS', '#0A1A4A']),
  },
  {
    id: 'kabaddi-night', name: 'Kakkanad Kabaddi Night', sport: 'kabaddi', organiser: { name: 'Thrikkakara Youth Club', verified: false },
    startDate: iso(0), startTime: '19:00', reportMinutesBefore: 30, venue: { name: 'Municipal Court', area: 'Kakkanad', lat: 10.019, lng: 76.346 },
    format: 'Knockout', entryMode: 'team', squadMin: 7, squadMax: 10, fee: 1000, feeUnit: 'team', slotsTotal: 8, slotsFilled: 7,
    prizePool: 15000, prizeSplit: [8000, 5000, 2000], level: 'Open', registrationClosesAt: closes(0, 6), featured: false, rules: RULES.general,
    registeredPreview: P(['TY', '#071B49'], ['KR', '#0A2A8F']),
  },
  {
    id: 'chittethukara-sixes', name: 'Chittethukara Box Cricket Sixes', sport: 'cricket', organiser: { name: 'Box Cricket Kochi', verified: true },
    startDate: iso(0), startTime: '17:00', reportMinutesBefore: 30, venue: { name: 'Box Arena', area: 'Chittethukara', lat: 10.016, lng: 76.356 },
    format: '6-a-side · 5 overs', entryMode: 'team', squadMin: 6, squadMax: 8, fee: 1200, feeUnit: 'team', slotsTotal: 12, slotsFilled: 6,
    prizePool: 10000, prizeSplit: [6000, 3000, 1000], level: 'Beginner friendly', registrationClosesAt: closes(0, 4), featured: false, rules: RULES.cricket,
    registeredPreview: P(['BX', '#071B49'], ['CK', '#0A2A8F']),
  },
  {
    id: 'kalamassery-pickle', name: 'Kalamassery Pickleball Mixer', sport: 'pickleball', organiser: { name: 'Pickle Kochi', verified: true },
    startDate: iso(3), startTime: '06:30', reportMinutesBefore: 20, venue: { name: 'HMT Courts', area: 'Kalamassery', lat: 10.053, lng: 76.325 },
    format: 'Doubles · Round robin', entryMode: 'both', squadMin: 1, squadMax: 2, fee: 400, feeUnit: 'player', slotsTotal: 32, slotsFilled: 20,
    prizePool: 8000, prizeSplit: [4000, 2500, 1500], level: 'Beginner friendly', registrationClosesAt: closes(2), featured: false, rules: RULES.racket,
    registeredPreview: P(['PK', '#071B49'], ['AL', '#0A2A8F']),
  },
  {
    id: 'tr-edappally-badminton-open', name: 'Edappally Badminton Open', sport: 'badminton', organiser: { name: 'Edappally Smash Courts', verified: true },
    startDate: iso(3), endDate: iso(4), startTime: '07:30', reportMinutesBefore: 30, venue: { name: 'Edappally Smash Courts', area: 'Edappally', lat: 10.0273, lng: 76.3087 },
    format: 'Singles · Knockout', entryMode: 'solo', squadMin: 1, squadMax: 1, fee: 600, feeUnit: 'player', slotsTotal: 64, slotsFilled: 62,
    prizePool: 25000, prizeSplit: [12000, 8000, 5000], level: 'Intermediate+', registrationClosesAt: closes(1, 8), featured: true, rules: RULES.racket,
    registeredPreview: P(['VS', '#071B49'], ['NJ', '#0A2A8F'], ['AR', '#5A6688']),
  },
  {
    id: 'palarivattom-3x3', name: 'Palarivattom 3x3 Hoops', sport: 'basketball', organiser: { name: 'Palarivattom Sports Complex', verified: true },
    startDate: iso(5), startTime: '16:00', reportMinutesBefore: 30, venue: { name: 'Palarivattom Sports Complex', area: 'Palarivattom', lat: 10.001, lng: 76.306 },
    format: '3x3 · Pools + KO', entryMode: 'team', squadMin: 3, squadMax: 4, fee: 800, feeUnit: 'team', slotsTotal: 16, slotsFilled: 9,
    prizePool: 12000, prizeSplit: [6000, 4000, 2000], level: 'Open', registrationClosesAt: closes(4), featured: false, rules: RULES.general,
    registeredPreview: P(['PH', '#071B49'], ['DK', '#0A2A8F']),
  },
  {
    id: 'kaloor-volley', name: 'Kaloor Monsoon Volley Cup', sport: 'volleyball', organiser: { name: 'Kaloor Sports Club', verified: false },
    startDate: iso(11), startTime: '15:00', reportMinutesBefore: 30, venue: { name: 'Kaloor Community Ground', area: 'Kaloor', lat: 9.997, lng: 76.299 },
    format: '6-a-side · Knockout', entryMode: 'team', squadMin: 6, squadMax: 9, fee: 1500, feeUnit: 'team', slotsTotal: 12, slotsFilled: 4,
    prizePool: 20000, prizeSplit: [10000, 6000, 4000], level: 'Open', registrationClosesAt: closes(9), featured: false, rules: RULES.general,
    registeredPreview: P(['KS', '#071B49']),
  },
  {
    id: 'tr-pickleball-beginners', name: 'Kakkanad Pickleball Starter Series', sport: 'pickleball', organiser: { name: 'Pickle Kochi', verified: true },
    startDate: iso(9), startTime: '07:00', reportMinutesBefore: 20, venue: { name: 'Rajagiri Courts', area: 'Kakkanad', lat: 10.0285, lng: 76.3465 },
    format: 'Doubles · Ladder', entryMode: 'both', squadMin: 1, squadMax: 2, fee: 300, feeUnit: 'player', slotsTotal: 24, slotsFilled: 8,
    prizePool: 5000, prizeSplit: [2500, 1500, 1000], level: 'Beginner friendly', registrationClosesAt: closes(7), featured: false, rules: RULES.racket,
    registeredPreview: P(['RJ', '#071B49'], ['MT', '#0A2A8F']),
  },
  {
    id: 'vyttila-hub-t20', name: 'Vyttila Hub T20 Bash', sport: 'cricket', organiser: { name: 'Vyttila Cricket Club', verified: true },
    startDate: iso(13), endDate: iso(14), startTime: '06:30', reportMinutesBefore: 30, venue: { name: 'Vyttila Hub Ground', area: 'Vyttila', lat: 9.968, lng: 76.318 },
    format: 'T20 · League + KO', entryMode: 'team', squadMin: 11, squadMax: 15, fee: 5000, feeUnit: 'team', slotsTotal: 8, slotsFilled: 3,
    prizePool: 75000, prizeSplit: [40000, 25000, 10000], level: 'Intermediate+', registrationClosesAt: closes(10), featured: false, rules: RULES.cricket,
    registeredPreview: P(['VC', '#071B49'], ['MS', '#0A2A8F']),
  },
  {
    id: 'tr-u14-summer-cricket', name: 'Ernakulam U-14 Cricket Camp Cup', sport: 'cricket', organiser: { name: 'Hill Palace Cricket Academy', verified: true },
    startDate: iso(10), startTime: '07:00', reportMinutesBefore: 45, venue: { name: 'Hill Palace Cricket Ground', area: 'Thrippunithura', lat: 9.953, lng: 76.364 },
    format: 'T15 · League', entryMode: 'team', squadMin: 11, squadMax: 14, fee: 2000, feeUnit: 'team', slotsTotal: 10, slotsFilled: 6,
    prizePool: 20000, prizeSplit: [10000, 6000, 4000], level: 'Beginner friendly', registrationClosesAt: closes(8), featured: false, rules: RULES.cricket,
    registeredPreview: P(['HP', '#071B49'], ['TA', '#0A2A8F']),
  },
  {
    id: 'aluva-football', name: 'Aluva Riverside Sevens', sport: 'football', organiser: { name: 'Aluva FC', verified: false },
    startDate: iso(16), startTime: '16:30', reportMinutesBefore: 30, venue: { name: 'Aluva Municipal Stadium', area: 'Aluva', lat: 10.1076, lng: 76.3516 },
    format: '7-a-side · Knockout', entryMode: 'team', squadMin: 7, squadMax: 10, fee: 2000, feeUnit: 'team', slotsTotal: 16, slotsFilled: 5,
    prizePool: 25000, prizeSplit: [12000, 8000, 5000], level: 'Open', registrationClosesAt: closes(14), featured: false, rules: RULES.football,
    registeredPreview: P(['AF', '#071B49']),
  },
  {
    id: 'panampilly-tt', name: 'Panampilly Table Tennis Classic', sport: 'table-tennis', organiser: { name: 'Panampilly Club', verified: true },
    startDate: iso(7), startTime: '09:00', reportMinutesBefore: 20, venue: { name: 'Panampilly Club', area: 'Panampilly Nagar', lat: 9.96, lng: 76.294 },
    format: 'Singles · Groups + KO', entryMode: 'solo', squadMin: 1, squadMax: 1, fee: 350, feeUnit: 'player', slotsTotal: 32, slotsFilled: 18,
    prizePool: 6000, prizeSplit: [3000, 2000, 1000], level: 'All levels', registrationClosesAt: closes(5), featured: false, rules: RULES.racket,
    registeredPreview: P(['PC', '#071B49']),
  },
  {
    id: 'tr-fortkochi-heritage-cup', name: 'Fort Kochi Heritage Sevens', sport: 'football', organiser: { name: 'Fort Kochi Sports Association', verified: true },
    startDate: iso(14), startTime: '16:00', reportMinutesBefore: 30, venue: { name: 'Parade Ground', area: 'Fort Kochi', lat: 9.9658, lng: 76.2421 },
    format: '7-a-side · League + KO', entryMode: 'team', squadMin: 7, squadMax: 10, fee: 2500, feeUnit: 'team', slotsTotal: 12, slotsFilled: 7,
    prizePool: 40000, prizeSplit: [20000, 12000, 8000], level: 'Open', registrationClosesAt: closes(11), featured: false, rules: RULES.football,
    registeredPreview: P(['FK', '#071B49'], ['MT', '#0A2A8F']),
  },
  {
    id: 'thevara-full', name: 'Thevara Night Futsal', sport: 'futsal', organiser: { name: 'Thevara Futsal', verified: false },
    startDate: iso(4), startTime: '20:00', reportMinutesBefore: 30, venue: { name: 'Thevara Futsal Arena', area: 'Thevara', lat: 9.937, lng: 76.296 },
    format: '5-a-side · Knockout', entryMode: 'team', squadMin: 5, squadMax: 7, fee: 1800, feeUnit: 'team', slotsTotal: 8, slotsFilled: 8,
    prizePool: 10000, prizeSplit: [6000, 3000, 1000], level: 'Open', registrationClosesAt: closes(3), featured: false, rules: RULES.football,
    registeredPreview: P(['TF', '#071B49']),
  },
];

const MY_TEAMS: MyTeam[] = [
  { id: 'team-strikers', name: 'Kakkanad Strikers', initials: 'KS', color: '#071B49', sport: 'cricket', players: 11 },
  { id: 'team-infopark-xi', name: 'InfoPark XI', initials: 'IX', color: '#0A2A8F', sport: 'cricket', players: 6 },
  { id: 'team-vyttila-fc', name: 'Vyttila FC', initials: 'VF', color: '#071B49', sport: 'football', players: 4 },
];
const PARTNERS: Partner[] = [
  { id: 'p-anjali', name: 'Anjali Nair', initials: 'AN', detail: 'Badminton · Intermediate' },
  { id: 'p-rahul', name: 'Rahul Krishnan', initials: 'RK', detail: 'Badminton · Advanced' },
  { id: 'p-sneha', name: 'Sneha Joseph', initials: 'SJ', detail: 'Pickleball · Beginner' },
  { id: 'p-vivek', name: 'Vivek Menon', initials: 'VM', detail: 'Table Tennis · Intermediate' },
  { id: 'p-farhan', name: 'Farhan Ali', initials: 'FA', detail: 'Badminton · Beginner' },
];
/** Signed-in demo player's registrations (seeded so "My tournaments" has content). */
const REGISTRATIONS: Registration[] = [
  { registrationId: 'MM-SHO-0098', tournamentId: 'shuttle-hub-open', mode: 'singles', playerName: 'You', playersCount: 1, squadMin: 1, amount: 550, paid: true, status: 'confirmed' },
  { registrationId: 'MM-VHT-0112', tournamentId: 'vyttila-hub-t20', mode: 'team', teamName: 'InfoPark XI', playersCount: 6, squadMin: 11, amount: 5050, paid: true, status: 'squad-short' },
  // A waitlist offer (the backend's offer_next): unpaid, 2-hour deadline, shows as "Payment pending — Pay now".
  {
    registrationId: 'MM-PTT-0131',
    tournamentId: 'panampilly-tt',
    mode: 'solo',
    playerName: 'You',
    playersCount: 1,
    squadMin: 1,
    amount: 400,
    paid: false,
    status: 'payment-pending',
    holdExpiresAt: new Date(Date.now() + 2 * 3600000).toISOString(),
    paymentOrder: { orderId: 'order_offer_demo', amount: 400 },
  },
];
const ago = (days: number) => iso(-days);
const COMPLETED: CompletedEntry[] = [
  { registrationId: 'MM-KMC-0044', tournament: { id: 'past-kakkanad-monsoon', name: 'Kakkanad Monsoon Cup', sport: 'cricket', endDate: ago(12) }, teamName: 'Kakkanad Strikers', result: { place: 1, label: 'WINNER', short: '1', summary: 'Won the final by 4 wickets', prizeWon: 15000 } },
  { registrationId: 'MM-ISL-0031', tournament: { id: 'past-infopark-league', name: 'InfoPark Super League', sport: 'football', endDate: ago(40) }, teamName: 'Vyttila FC', result: { place: 2, label: 'RUNNER-UP', short: '2', summary: 'Lost the final 1–2', prizeWon: 8000 } },
  { registrationId: 'MM-ESS-0027', tournament: { id: 'past-edappally-smash', name: 'Edappally Smash Series', sport: 'badminton', endDate: ago(64) }, playerName: 'You', result: { place: 3, label: '3RD PLACE', short: '3', summary: 'Won the bronze play-off 21–17, 21–19', prizeWon: 3000 } },
  { registrationId: 'MM-KPL-0009', tournament: { id: 'past-kpl-2025', name: 'Kakkanad Premier League 2025', sport: 'cricket', endDate: ago(90) }, teamName: 'Kakkanad Strikers', result: { place: null, label: 'SEMI-FINAL', short: 'SF', summary: 'Lost the semi-final by 12 runs', prizeWon: 0 } },
  { registrationId: 'MM-PPB-0003', tournament: { id: 'past-panampilly-pickle', name: 'Panampilly Pickleball Bash', sport: 'pickleball', endDate: ago(120) }, playerName: 'You', result: { place: null, label: 'QUARTER-FINAL', short: 'QF', summary: 'Out in the quarter-final, 9–11', prizeWon: 0 } },
  { registrationId: 'MM-KKN-0002', tournament: { id: 'past-kabaddi-nights', name: 'Kochi Kabaddi Nights', sport: 'kabaddi', endDate: ago(160) }, teamName: 'Kakkanad Strikers', result: { place: null, label: 'GROUP STAGE', short: 'Group', summary: 'Finished 3rd in Group B', prizeWon: 0 } },
];

const wait = (ms = 380) => new Promise<void>((r) => setTimeout(r, ms + Math.random() * 200));
const todayIso = () => iso(0);


// ── endpoints ──────────────────────────────────────────────────────────────
/** Mock of GET /tournaments?lat&lng&rangeKm&dateFrom&dateTo&sport&q&filters&sort&page */
export async function listTournaments(p: ListParams): Promise<ListResult> {
  await wait();
  const q = p.q?.trim().toLowerCase();
  const f = p.filters ?? {};
  const all = DB.map((t) => ({ ...t, distanceKm: haversineKm(p, t.venue) })).filter(
    (t) =>
      spotsLeft(t) > 0 && // full tournaments are hidden (no waitlist yet)
      !isClosed(t) &&
      t.distanceKm <= p.rangeKm &&
      (!p.dateFrom || t.startDate >= p.dateFrom) &&
      (!p.dateTo || t.startDate <= p.dateTo) &&
      (!p.sport || t.sport === p.sport) &&
      (!q || t.name.toLowerCase().includes(q) || t.venue.name.toLowerCase().includes(q) || t.venue.area.toLowerCase().includes(q)) &&
      (!f.solo || t.entryMode !== 'team') &&
      (!f.beginner || t.level === 'Beginner friendly' || t.level === 'All levels') &&
      (!f.prize20k || t.prizePool >= 20000) &&
      (f.maxFee === undefined || t.fee <= f.maxFee) &&
      (!f.level || t.level === f.level) &&
      (!f.entry || (f.entry === 'team' ? t.entryMode !== 'solo' : t.entryMode !== 'team')),
  );
  const sort = p.sort ?? 'soonest';
  all.sort((a, b) =>
    sort === 'nearest'
      ? a.distanceKm - b.distanceKm
      : sort === 'fee'
        ? a.fee - b.fee
        : sort === 'prize'
          ? b.prizePool - a.prizePool
          : `${a.startDate}${a.startTime}`.localeCompare(`${b.startDate}${b.startTime}`),
  );
  const page = p.page ?? 0;
  const size = p.pageSize ?? 20;
  const today = todayIso();
  return {
    items: all.slice(page * size, (page + 1) * size),
    total: all.length,
    todayCount: all.filter((t) => t.startDate === today).length,
    venueCount: new Set(all.map((t) => t.venue.name)).size,
    hasMore: (page + 1) * size < all.length,
    page,
  };
}

/** Mock of GET /tournaments/:id */
export async function getTournament(id: string, from?: LatLng): Promise<JoinTournamentItem | null> {
  await wait(300);
  const t = DB.find((x) => x.id === id);
  if (!t) return null;
  return { ...t, distanceKm: from ? haversineKm(from, t.venue) : 0 };
}

/** Mock of GET /me/teams?sport */
export async function getMyTeams(sport: string): Promise<MyTeam[]> {
  await wait(250);
  return MY_TEAMS.filter((t) => t.sport === sport);
}

/** Mock of POST /teams → the captain is the only player until invites are accepted. */
export async function createTeam(input: { name: string; sport: string; area?: string }): Promise<MyTeam & { inviteLink: string }> {
  await wait(300);
  const initials = input.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'MT';
  const team: MyTeam = { id: `team-${Date.now()}`, name: input.name.trim(), initials, color: '#071B49', sport: input.sport, players: 1 };
  MY_TEAMS.push(team);
  return { ...team, inviteLink: `https://meramaidaan.app/t/${team.id}` };
}

/** Mock of GET /players/search?q (public profiles only). */
export async function searchPartners(q: string): Promise<Partner[]> {
  await wait(200);
  const s = q.trim().toLowerCase().replace(/\s/g, '');
  if (!s) return PARTNERS.slice(0, 3);
  return PARTNERS.filter((p) => p.name.toLowerCase().replace(/\s/g, '').includes(s));
}

/** The backend's mode rule (fees.check_mode): team → team, solo → solo, both → singles | doubles; else 422. */
const MODES: Record<EntryMode, readonly string[]> = { team: ['team'], solo: ['solo'], both: ['singles', 'doubles'] };
function checkMode(t: JoinTournament, mode: string) {
  const allowed = MODES[t.entryMode];
  if (!allowed.includes(mode)) {
    const msg = `Choose how to enter: ${allowed.join(' or ')}.`;
    throw new ApiError(422, 'VALIDATION_ERROR', msg, { mode: msg });
  }
}

/** Mock of GET /tournaments/:id/quote?mode — fees are always decided by the server. */
export async function getQuote(t: JoinTournament, mode: RegisterInput['mode']): Promise<Quote> {
  await wait(150);
  checkMode(t, mode);
  const qty = mode === 'doubles' ? 2 : 1;
  const entry = t.fee * qty;
  const platform = 50;
  return {
    lines: [
      { label: qty > 1 ? `Entry fee (×${qty} players)` : 'Entry fee', amount: entry },
      { label: 'Platform fee', amount: platform },
    ],
    total: entry + platform,
  };
}

const code = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 3)
    .map((w) => w[0]!.toUpperCase())
    .join('')
    .padEnd(3, 'X');

/** Mock of POST /registrations → holds a slot and returns a payment order. */
export async function registerTournament(input: RegisterInput): Promise<RegisterResult> {
  await wait(500);
  const t = DB.find((x) => x.id === input.tournamentId);
  const forceTaken = (globalThis as { __mmSlotTaken?: boolean }).__mmSlotTaken;
  if (!t || spotsLeft(t) === 0 || forceTaken) throw new SlotTakenError();
  checkMode(t, input.mode);
  if (REGISTRATIONS.some((r) => r.tournamentId === t.id && r.status !== 'cancelled'))
    throw new ApiError(409, 'CONFLICT', "You're already registered for this tournament.");
  const quote = await getQuote(t, input.mode);
  const registrationId = `MM-${code(t.name)}-${String(150 + REGISTRATIONS.length + 1).padStart(4, '0')}`;
  const team = input.teamId ? MY_TEAMS.find((m) => m.id === input.teamId) : undefined;
  const partner = input.partnerId ? PARTNERS.find((x) => x.id === input.partnerId) : undefined;
  const players = team?.players ?? (input.mode === 'doubles' ? 2 : 1);
  const registration: Registration = {
    registrationId,
    tournamentId: t.id,
    mode: input.mode,
    teamName: team?.name,
    playerName: team ? undefined : 'You',
    partnerName: partner?.name,
    playersCount: players,
    squadMin: input.mode === 'team' ? t.squadMin : 1,
    amount: quote.total,
    paid: false,
    status: 'payment-pending',
    holdExpiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
    paymentOrder: { orderId: `order_${Date.now()}`, amount: quote.total },
  };
  REGISTRATIONS.push(registration);
  const { paymentOrder, ...shape } = registration;
  return { registrationId, registration: shape, paymentOrder: paymentOrder! };
}

/**
 * TODO(payments): open the payment provider checkout (e.g. Razorpay) with the
 * server order. Never collect or store card details in the app.
 * DEV: set `globalThis.__mmPaymentOutcome` to 'failed' | 'cancelled' to preview those paths.
 */
export async function startPayment(order: PaymentOrder): Promise<PaymentOutcome> {
  void order;
  await wait(900);
  const forced = (globalThis as { __mmPaymentOutcome?: PaymentOutcome }).__mmPaymentOutcome;
  return forced ?? 'success';
}

/** Mock of POST /registrations/:id/confirm with the provider's payment id + signature. */
export async function confirmPayment(registrationId: string, proof?: PaymentProof): Promise<Registration> {
  void proof;
  await wait(300);
  const r = REGISTRATIONS.find((x) => x.registrationId === registrationId);
  if (!r) throw new Error('Registration not found');
  r.paid = true;
  r.holdExpiresAt = undefined;
  r.paymentOrder = undefined;
  r.status = r.mode === 'doubles' ? 'partner-pending' : r.mode === 'team' && r.playersCount < r.squadMin ? 'squad-short' : 'confirmed';
  DB = DB.map((t) => (t.id === r.tournamentId ? { ...t, slotsFilled: Math.min(t.slotsTotal, t.slotsFilled + 1) } : t));
  return r;
}

/** Mock: drop the unpaid hold so the slot is free again. */
export async function releaseRegistration(registrationId: string): Promise<void> {
  const i = REGISTRATIONS.findIndex((x) => x.registrationId === registrationId && !x.paid);
  if (i >= 0) REGISTRATIONS.splice(i, 1);
}

/** Mock: nobody invites the demo player, so there is nothing to accept. */
export async function acceptPartnerInvite(registrationId: string): Promise<Registration | null> {
  void registrationId;
  return null;
}

export async function getRegistration(registrationId: string): Promise<Registration | null> {
  await wait(150);
  return REGISTRATIONS.find((x) => x.registrationId === registrationId) ?? null;
}

/** TODO(notifications): schedule local reminders 24 h and 2 h before the report time (expo-notifications). */
export async function scheduleReminders(t: JoinTournament): Promise<void> {
  void t;
}

/** Mock of GET /me/registrations?status=upcoming — soonest first. */
export async function myUpcoming(from?: LatLng): Promise<UpcomingEntry[]> {
  await wait(250);
  const today = todayIso();
  return REGISTRATIONS.filter((r) => r.paid || r.status === 'payment-pending')
    .map((r) => {
      const t = DB.find((x) => x.id === r.tournamentId);
      return t && (t.endDate ?? t.startDate) >= today ? { ...r, tournament: { ...t, distanceKm: from ? haversineKm(from, t.venue) : 0 }, partnerInvite: false } : null;
    })
    .filter((x): x is UpcomingEntry => !!x)
    .sort((a, b) => `${a.tournament.startDate}${a.tournament.startTime}`.localeCompare(`${b.tournament.startDate}${b.tournament.startTime}`));
}

/** Mock of GET /me/registrations?status=completed&page — newest first. Also feeds the Sports Passport. */
export async function myCompleted(page = 0, pageSize = 10): Promise<CompletedPage> {
  await wait(250);
  const all = [...COMPLETED].sort((a, b) => b.tournament.endDate.localeCompare(a.tournament.endDate));
  return {
    items: all.slice(page * pageSize, (page + 1) * pageSize),
    hasMore: (page + 1) * pageSize < all.length,
    stats: {
      played: all.length,
      titles: all.filter((c) => c.result.place === 1).length,
      podiums: all.filter((c) => c.result.place !== null).length,
      won: all.reduce((s, c) => s + c.result.prizeWon, 0),
    },
  };
}

/** Mock: nothing is cached per player. */
export function resetTournamentSession(): void {}
