import type { Area } from '@/data/types';

/**
 * Join-a-tournament service. DESIGN PHASE: typed mock with fake latency.
 * TODO(api): replace each function body with the real endpoint; screens only
 * depend on these types and signatures.
 */

export type LatLng = { lat: number; lng: number };
export type EntryMode = 'team' | 'solo' | 'both';
export type Level = 'Open' | 'Beginner friendly' | 'Intermediate+' | 'All levels';
export type FeeUnit = 'team' | 'player' | 'pair';

export type JoinTournament = {
  id: string;
  name: string;
  /** Sport catalog id (see SPORTS_CATALOG). */
  sport: string;
  organiser: { name: string; verified: boolean };
  startDate: string; // ISO date (yyyy-mm-dd)
  endDate?: string;
  startTime: string; // "07:00" 24 h
  reportMinutesBefore: number;
  venue: { name: string; area: string; lat: number; lng: number };
  format: string; // "T10 · Knockout"
  entryMode: EntryMode;
  squadMin: number;
  squadMax: number;
  fee: number; // INR
  feeUnit: FeeUnit;
  slotsTotal: number;
  slotsFilled: number;
  prizePool: number;
  prizeSplit: [number, number, number];
  level: Level;
  registrationClosesAt: string; // ISO datetime
  featured: boolean;
  rules: string[];
  /** Initials + kit colour of a few registered teams/players (API data). */
  registeredPreview: { initials: string; color: string }[];
};

/** A list item: the tournament plus its distance from the search centre. */
export type JoinTournamentItem = JoinTournament & { distanceKm: number };

export type QuickFilters = { solo?: boolean; beginner?: boolean; prize20k?: boolean; maxFee?: number; level?: Level; entry?: 'team' | 'solo' };
export type SortKey = 'soonest' | 'nearest' | 'fee' | 'prize';

export type ListParams = LatLng & {
  rangeKm: number;
  dateFrom?: string; // yyyy-mm-dd inclusive
  dateTo?: string;
  sport?: string;
  q?: string;
  filters?: QuickFilters;
  sort?: SortKey;
  page?: number;
  pageSize?: number;
};

export type ListResult = {
  items: JoinTournamentItem[];
  total: number;
  /** Counts for the map pill (whole result set, not just this page). */
  todayCount: number;
  venueCount: number;
  hasMore: boolean;
  page: number;
};

export type MyTeam = { id: string; name: string; initials: string; color: string; sport: string; players: number };
export type Partner = { id: string; name: string; initials: string; phoneMasked: string };
export type Quote = { lines: { label: string; amount: number }[]; total: number };
export type PaymentOrder = { orderId: string; amount: number };
export type RegisterInput = { tournamentId: string; mode: 'team' | 'solo' | 'singles' | 'doubles'; teamId?: string; partnerId?: string };
export type Registration = { registrationId: string; tournamentId: string; mode: RegisterInput['mode']; teamName?: string; amount: number; paid: boolean };

export class SlotTakenError extends Error {
  constructor() {
    super('Sorry, this filled up');
  }
}

/** Area centres (fallback when location is off). */
export const AREA_CENTRES: Record<Area, LatLng> = {
  Kakkanad: { lat: 10.0159, lng: 76.3419 },
  Edappally: { lat: 10.0261, lng: 76.3083 },
  Kaloor: { lat: 9.9972, lng: 76.2997 },
  Vyttila: { lat: 9.9673, lng: 76.3184 },
  'Fort Kochi': { lat: 9.9658, lng: 76.2421 },
  'Panampilly Nagar': { lat: 9.9603, lng: 76.2945 },
  Palarivattom: { lat: 10.0035, lng: 76.3069 },
  Thrippunithura: { lat: 9.9439, lng: 76.3482 },
  Aluva: { lat: 10.1076, lng: 76.3516 },
  'Marine Drive': { lat: 9.9822, lng: 76.2756 },
};

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// ── mock data ──────────────────────────────────────────────────────────────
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
    registeredPreview: P(['KS', '#1240D6'], ['IX', '#0A2A8F'], ['TR', '#5A6688'], ['EB', '#0A1A4A']),
  },
  {
    id: 'shuttle-hub-open', name: 'Shuttle Hub Open', sport: 'badminton', organiser: { name: 'Shuttle Hub', verified: true },
    startDate: iso(8), startTime: '08:00', reportMinutesBefore: 30, venue: { name: 'Shuttle Hub', area: 'Kakkanad', lat: 10.023, lng: 76.33 },
    format: 'Singles & Doubles', entryMode: 'both', squadMin: 1, squadMax: 2, fee: 500, feeUnit: 'player', slotsTotal: 48, slotsFilled: 31,
    prizePool: 20000, prizeSplit: [10000, 6000, 4000], level: 'All levels', registrationClosesAt: closes(6), featured: false, rules: RULES.racket,
    registeredPreview: P(['AM', '#1240D6'], ['RK', '#0A2A8F'], ['SN', '#5A6688']),
  },
  {
    id: 'tr-infopark-5s', name: 'InfoPark Corporate 5s', sport: 'football', organiser: { name: 'InfoPark Sports Council', verified: true },
    startDate: iso(6), startTime: '18:30', reportMinutesBefore: 30, venue: { name: 'InfoPark Arena Turf', area: 'Kakkanad', lat: 10.0105, lng: 76.364 },
    format: '5-a-side · League + KO', entryMode: 'team', squadMin: 5, squadMax: 8, fee: 3000, feeUnit: 'team', slotsTotal: 12, slotsFilled: 10,
    prizePool: 30000, prizeSplit: [15000, 10000, 5000], level: 'Intermediate+', registrationClosesAt: closes(4), featured: false, rules: RULES.football,
    registeredPreview: P(['UST', '#1240D6'], ['TCS', '#0A2A8F'], ['IBS', '#0A1A4A']),
  },
  {
    id: 'kabaddi-night', name: 'Kakkanad Kabaddi Night', sport: 'kabaddi', organiser: { name: 'Thrikkakara Youth Club', verified: false },
    startDate: iso(0), startTime: '19:00', reportMinutesBefore: 30, venue: { name: 'Municipal Court', area: 'Kakkanad', lat: 10.019, lng: 76.346 },
    format: 'Knockout', entryMode: 'team', squadMin: 7, squadMax: 10, fee: 1000, feeUnit: 'team', slotsTotal: 8, slotsFilled: 7,
    prizePool: 15000, prizeSplit: [8000, 5000, 2000], level: 'Open', registrationClosesAt: closes(0, 6), featured: false, rules: RULES.general,
    registeredPreview: P(['TY', '#1240D6'], ['KR', '#0A2A8F']),
  },
  {
    id: 'chittethukara-sixes', name: 'Chittethukara Box Cricket Sixes', sport: 'cricket', organiser: { name: 'Box Cricket Kochi', verified: true },
    startDate: iso(0), startTime: '17:00', reportMinutesBefore: 30, venue: { name: 'Box Arena', area: 'Chittethukara', lat: 10.016, lng: 76.356 },
    format: '6-a-side · 5 overs', entryMode: 'team', squadMin: 6, squadMax: 8, fee: 1200, feeUnit: 'team', slotsTotal: 12, slotsFilled: 6,
    prizePool: 10000, prizeSplit: [6000, 3000, 1000], level: 'Beginner friendly', registrationClosesAt: closes(0, 4), featured: false, rules: RULES.cricket,
    registeredPreview: P(['BX', '#1240D6'], ['CK', '#0A2A8F']),
  },
  {
    id: 'kalamassery-pickle', name: 'Kalamassery Pickleball Mixer', sport: 'pickleball', organiser: { name: 'Pickle Kochi', verified: true },
    startDate: iso(3), startTime: '06:30', reportMinutesBefore: 20, venue: { name: 'HMT Courts', area: 'Kalamassery', lat: 10.053, lng: 76.325 },
    format: 'Doubles · Round robin', entryMode: 'both', squadMin: 1, squadMax: 2, fee: 400, feeUnit: 'player', slotsTotal: 32, slotsFilled: 20,
    prizePool: 8000, prizeSplit: [4000, 2500, 1500], level: 'Beginner friendly', registrationClosesAt: closes(2), featured: false, rules: RULES.racket,
    registeredPreview: P(['PK', '#1240D6'], ['AL', '#0A2A8F']),
  },
  {
    id: 'tr-edappally-badminton-open', name: 'Edappally Badminton Open', sport: 'badminton', organiser: { name: 'Edappally Smash Courts', verified: true },
    startDate: iso(3), endDate: iso(4), startTime: '07:30', reportMinutesBefore: 30, venue: { name: 'Edappally Smash Courts', area: 'Edappally', lat: 10.0273, lng: 76.3087 },
    format: 'Singles · Knockout', entryMode: 'solo', squadMin: 1, squadMax: 1, fee: 600, feeUnit: 'player', slotsTotal: 64, slotsFilled: 62,
    prizePool: 25000, prizeSplit: [12000, 8000, 5000], level: 'Intermediate+', registrationClosesAt: closes(1, 8), featured: false, rules: RULES.racket,
    registeredPreview: P(['VS', '#1240D6'], ['NJ', '#0A2A8F'], ['AR', '#5A6688']),
  },
  {
    id: 'palarivattom-3x3', name: 'Palarivattom 3x3 Hoops', sport: 'basketball', organiser: { name: 'Palarivattom Sports Complex', verified: true },
    startDate: iso(5), startTime: '16:00', reportMinutesBefore: 30, venue: { name: 'Palarivattom Sports Complex', area: 'Palarivattom', lat: 10.001, lng: 76.306 },
    format: '3x3 · Pools + KO', entryMode: 'team', squadMin: 3, squadMax: 4, fee: 800, feeUnit: 'team', slotsTotal: 16, slotsFilled: 9,
    prizePool: 12000, prizeSplit: [6000, 4000, 2000], level: 'Open', registrationClosesAt: closes(4), featured: false, rules: RULES.general,
    registeredPreview: P(['PH', '#1240D6'], ['DK', '#0A2A8F']),
  },
  {
    id: 'kaloor-volley', name: 'Kaloor Monsoon Volley Cup', sport: 'volleyball', organiser: { name: 'Kaloor Sports Club', verified: false },
    startDate: iso(11), startTime: '15:00', reportMinutesBefore: 30, venue: { name: 'Kaloor Community Ground', area: 'Kaloor', lat: 9.997, lng: 76.299 },
    format: '6-a-side · Knockout', entryMode: 'team', squadMin: 6, squadMax: 9, fee: 1500, feeUnit: 'team', slotsTotal: 12, slotsFilled: 4,
    prizePool: 20000, prizeSplit: [10000, 6000, 4000], level: 'Open', registrationClosesAt: closes(9), featured: false, rules: RULES.general,
    registeredPreview: P(['KS', '#1240D6']),
  },
  {
    id: 'tr-pickleball-beginners', name: 'Kakkanad Pickleball Starter Series', sport: 'pickleball', organiser: { name: 'Pickle Kochi', verified: true },
    startDate: iso(9), startTime: '07:00', reportMinutesBefore: 20, venue: { name: 'Rajagiri Courts', area: 'Kakkanad', lat: 10.0285, lng: 76.3465 },
    format: 'Doubles · Ladder', entryMode: 'both', squadMin: 1, squadMax: 2, fee: 300, feeUnit: 'player', slotsTotal: 24, slotsFilled: 8,
    prizePool: 5000, prizeSplit: [2500, 1500, 1000], level: 'Beginner friendly', registrationClosesAt: closes(7), featured: false, rules: RULES.racket,
    registeredPreview: P(['RJ', '#1240D6'], ['MT', '#0A2A8F']),
  },
  {
    id: 'vyttila-hub-t20', name: 'Vyttila Hub T20 Bash', sport: 'cricket', organiser: { name: 'Vyttila Cricket Club', verified: true },
    startDate: iso(13), endDate: iso(14), startTime: '06:30', reportMinutesBefore: 30, venue: { name: 'Vyttila Hub Ground', area: 'Vyttila', lat: 9.968, lng: 76.318 },
    format: 'T20 · League + KO', entryMode: 'team', squadMin: 11, squadMax: 15, fee: 5000, feeUnit: 'team', slotsTotal: 8, slotsFilled: 3,
    prizePool: 75000, prizeSplit: [40000, 25000, 10000], level: 'Intermediate+', registrationClosesAt: closes(10), featured: false, rules: RULES.cricket,
    registeredPreview: P(['VC', '#1240D6'], ['MS', '#0A2A8F']),
  },
  {
    id: 'tr-u14-summer-cricket', name: 'Ernakulam U-14 Cricket Camp Cup', sport: 'cricket', organiser: { name: 'Hill Palace Cricket Academy', verified: true },
    startDate: iso(10), startTime: '07:00', reportMinutesBefore: 45, venue: { name: 'Hill Palace Cricket Ground', area: 'Thrippunithura', lat: 9.953, lng: 76.364 },
    format: 'T15 · League', entryMode: 'team', squadMin: 11, squadMax: 14, fee: 2000, feeUnit: 'team', slotsTotal: 10, slotsFilled: 6,
    prizePool: 20000, prizeSplit: [10000, 6000, 4000], level: 'Beginner friendly', registrationClosesAt: closes(8), featured: false, rules: RULES.cricket,
    registeredPreview: P(['HP', '#1240D6'], ['TA', '#0A2A8F']),
  },
  {
    id: 'aluva-football', name: 'Aluva Riverside Sevens', sport: 'football', organiser: { name: 'Aluva FC', verified: false },
    startDate: iso(16), startTime: '16:30', reportMinutesBefore: 30, venue: { name: 'Aluva Municipal Stadium', area: 'Aluva', lat: 10.1076, lng: 76.3516 },
    format: '7-a-side · Knockout', entryMode: 'team', squadMin: 7, squadMax: 10, fee: 2000, feeUnit: 'team', slotsTotal: 16, slotsFilled: 5,
    prizePool: 25000, prizeSplit: [12000, 8000, 5000], level: 'Open', registrationClosesAt: closes(14), featured: false, rules: RULES.football,
    registeredPreview: P(['AF', '#1240D6']),
  },
  {
    id: 'panampilly-tt', name: 'Panampilly Table Tennis Classic', sport: 'table-tennis', organiser: { name: 'Panampilly Club', verified: true },
    startDate: iso(7), startTime: '09:00', reportMinutesBefore: 20, venue: { name: 'Panampilly Club', area: 'Panampilly Nagar', lat: 9.96, lng: 76.294 },
    format: 'Singles · Groups + KO', entryMode: 'solo', squadMin: 1, squadMax: 1, fee: 350, feeUnit: 'player', slotsTotal: 32, slotsFilled: 18,
    prizePool: 6000, prizeSplit: [3000, 2000, 1000], level: 'All levels', registrationClosesAt: closes(5), featured: false, rules: RULES.racket,
    registeredPreview: P(['PC', '#1240D6']),
  },
  {
    id: 'tr-fortkochi-heritage-cup', name: 'Fort Kochi Heritage Sevens', sport: 'football', organiser: { name: 'Fort Kochi Sports Association', verified: true },
    startDate: iso(14), startTime: '16:00', reportMinutesBefore: 30, venue: { name: 'Parade Ground', area: 'Fort Kochi', lat: 9.9658, lng: 76.2421 },
    format: '7-a-side · League + KO', entryMode: 'team', squadMin: 7, squadMax: 10, fee: 2500, feeUnit: 'team', slotsTotal: 12, slotsFilled: 7,
    prizePool: 40000, prizeSplit: [20000, 12000, 8000], level: 'Open', registrationClosesAt: closes(11), featured: false, rules: RULES.football,
    registeredPreview: P(['FK', '#1240D6'], ['MT', '#0A2A8F']),
  },
  {
    id: 'thevara-full', name: 'Thevara Night Futsal', sport: 'futsal', organiser: { name: 'Thevara Futsal', verified: false },
    startDate: iso(4), startTime: '20:00', reportMinutesBefore: 30, venue: { name: 'Thevara Futsal Arena', area: 'Thevara', lat: 9.937, lng: 76.296 },
    format: '5-a-side · Knockout', entryMode: 'team', squadMin: 5, squadMax: 7, fee: 1800, feeUnit: 'team', slotsTotal: 8, slotsFilled: 8,
    prizePool: 10000, prizeSplit: [6000, 3000, 1000], level: 'Open', registrationClosesAt: closes(3), featured: false, rules: RULES.football,
    registeredPreview: P(['TF', '#1240D6']),
  },
];

const MY_TEAMS: MyTeam[] = [
  { id: 'team-strikers', name: 'Kakkanad Strikers', initials: 'KS', color: '#1240D6', sport: 'cricket', players: 11 },
  { id: 'team-infopark-xi', name: 'InfoPark XI', initials: 'IX', color: '#0A2A8F', sport: 'cricket', players: 6 },
  { id: 'team-vyttila-fc', name: 'Vyttila FC', initials: 'VF', color: '#1240D6', sport: 'football', players: 4 },
];
const PARTNERS: Partner[] = [
  { id: 'p-anjali', name: 'Anjali Nair', initials: 'AN', phoneMasked: '+91 98•• ••21 09' },
  { id: 'p-rahul', name: 'Rahul Krishnan', initials: 'RK', phoneMasked: '+91 94•• ••77 31' },
  { id: 'p-sneha', name: 'Sneha Joseph', initials: 'SJ', phoneMasked: '+91 81•• ••40 56' },
  { id: 'p-vivek', name: 'Vivek Menon', initials: 'VM', phoneMasked: '+91 99•• ••12 88' },
  { id: 'p-farhan', name: 'Farhan Ali', initials: 'FA', phoneMasked: '+91 70•• ••65 02' },
];
const REGISTRATIONS: Registration[] = [];

const wait = (ms = 380) => new Promise<void>((r) => setTimeout(r, ms + Math.random() * 200));
const todayIso = () => iso(0);

export const spotsLeft = (t: JoinTournament) => Math.max(0, t.slotsTotal - t.slotsFilled);
export const isClosed = (t: JoinTournament, now = Date.now()) => new Date(t.registrationClosesAt).getTime() <= now;

// ── endpoints ──────────────────────────────────────────────────────────────
/** TODO(api): GET /tournaments?lat&lng&rangeKm&dateFrom&dateTo&sport&q&filters&sort&page */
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

/** TODO(api): GET /tournaments/:id */
export async function getTournament(id: string, from?: LatLng): Promise<JoinTournamentItem | null> {
  await wait(300);
  const t = DB.find((x) => x.id === id);
  if (!t) return null;
  return { ...t, distanceKm: from ? haversineKm(from, t.venue) : 0 };
}

/** TODO(api): GET /me/teams?sport */
export async function getMyTeams(sport: string): Promise<MyTeam[]> {
  await wait(250);
  return MY_TEAMS.filter((t) => t.sport === sport);
}

/** TODO(api): POST /teams → the captain is the only player until invites are accepted. */
export async function createTeam(input: { name: string; sport: string }): Promise<MyTeam & { inviteLink: string }> {
  await wait(300);
  const initials = input.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'MT';
  const team: MyTeam = { id: `team-${Date.now()}`, name: input.name.trim(), initials, color: '#1240D6', sport: input.sport, players: 1 };
  MY_TEAMS.push(team);
  return { ...team, inviteLink: `https://meramaidaan.app/t/${team.id}` };
}

/** TODO(api): GET /players/search?q (public profiles only). */
export async function searchPartners(q: string): Promise<Partner[]> {
  await wait(200);
  const s = q.trim().toLowerCase().replace(/\s/g, '');
  if (!s) return PARTNERS.slice(0, 3);
  return PARTNERS.filter((p) => p.name.toLowerCase().replace(/\s/g, '').includes(s) || p.phoneMasked.replace(/\D/g, '').includes(s));
}

/** TODO(api): GET /tournaments/:id/quote?mode — fees are always decided by the server. */
export async function getQuote(t: JoinTournament, mode: RegisterInput['mode']): Promise<Quote> {
  await wait(150);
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

/** TODO(api): POST /registrations → holds a slot and returns a payment order. */
export async function registerTournament(input: RegisterInput): Promise<{ registrationId: string; paymentOrder: PaymentOrder }> {
  await wait(500);
  const t = DB.find((x) => x.id === input.tournamentId);
  const forceTaken = (globalThis as { __mmSlotTaken?: boolean }).__mmSlotTaken;
  if (!t || spotsLeft(t) === 0 || forceTaken) throw new SlotTakenError();
  const quote = await getQuote(t, input.mode);
  const registrationId = `MM-${code(t.name)}-${String(150 + REGISTRATIONS.length + 1).padStart(4, '0')}`;
  const team = input.teamId ? MY_TEAMS.find((m) => m.id === input.teamId) : undefined;
  REGISTRATIONS.push({ registrationId, tournamentId: t.id, mode: input.mode, teamName: team?.name, amount: quote.total, paid: false });
  return { registrationId, paymentOrder: { orderId: `order_${Date.now()}`, amount: quote.total } };
}

export type PaymentOutcome = 'success' | 'cancelled' | 'failed';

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

/** TODO(api): POST /registrations/:id/confirm with the provider's payment id + signature. */
export async function confirmPayment(registrationId: string): Promise<Registration> {
  await wait(300);
  const r = REGISTRATIONS.find((x) => x.registrationId === registrationId);
  if (!r) throw new Error('Registration not found');
  r.paid = true;
  DB = DB.map((t) => (t.id === r.tournamentId ? { ...t, slotsFilled: Math.min(t.slotsTotal, t.slotsFilled + 1) } : t));
  return r;
}

export async function getRegistration(registrationId: string): Promise<Registration | null> {
  await wait(150);
  return REGISTRATIONS.find((x) => x.registrationId === registrationId) ?? null;
}

/** TODO(notifications): schedule local reminders 24 h and 2 h before the report time (expo-notifications). */
export async function scheduleReminders(t: JoinTournament): Promise<void> {
  void t;
}
