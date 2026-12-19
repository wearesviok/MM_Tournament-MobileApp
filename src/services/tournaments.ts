import type { Area } from '@/data/types';
import { isActiveSport } from '@/data/types';
import type { PublishedTournament } from '@/organise/types';
import { organise } from '@/services/organise';
import { NotConnectedError } from './notConnected';

/**
 * Join-a-tournament service. NOT CONNECTED YET: the only tournaments listed are the ones
 * published through Organise; registering and paying throw `NotConnectedError`.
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
  /** `approx`: the organiser didn't put it on the map, so no distance is shown and it has no pin. */
  venue: { name: string; area: string; lat: number; lng: number; approx?: boolean };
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
  /** yyyy-mm-dd, when registration hasn't opened yet. */
  opensOn?: string;
  featured: boolean;
  rules: string[];
  /** Initials + kit colour of a few registered teams/players (API data). */
  registeredPreview: { initials: string; color: string }[];
};

/** A list item: the tournament plus its distance from the search centre. */
export type JoinTournamentItem = JoinTournament & { distanceKm: number };

export type QuickFilters = { prize20k?: boolean; maxFee?: number; level?: Level; entry?: 'team' | 'solo' };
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
export type RegStatus = 'confirmed' | 'squad-short' | 'partner-pending' | 'waitlisted' | 'cancelled';
export type Registration = {
  registrationId: string;
  tournamentId: string;
  mode: RegisterInput['mode'];
  teamName?: string;
  playerName?: string;
  partnerName?: string;
  playersCount: number;
  squadMin: number;
  amount: number;
  paid: boolean;
  status: RegStatus;
  refund?: number;
};
/** Final placing: 1–3 = podium; otherwise the round reached. */
export type RegResult = { place: 1 | 2 | 3 | null; label: string; short: string; summary: string; prizeWon: number };
export type CompletedEntry = {
  registrationId: string;
  tournament: { id: string; name: string; sport: string; endDate: string };
  teamName?: string;
  playerName?: string;
  result: RegResult;
};
export type UpcomingEntry = Registration & { tournament: JoinTournamentItem };

export class SlotTakenError extends Error {
  constructor() {
    super('Sorry, this filled up');
  }
}

export class RegistrationClosedError extends Error {
  constructor() {
    super('Registration has closed');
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

const DAY = 86400000;
const iso = (days: number) => {
  const d = new Date(Date.now() + days * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** Entries always close by the report time, so nobody can pay for an event that has already begun. */
export function closeBeforeStart<T extends Pick<JoinTournament, 'startDate' | 'startTime' | 'reportMinutesBefore' | 'registrationClosesAt'>>(t: T): T {
  const latest = new Date(`${t.startDate}T${t.startTime}:00`).getTime() - t.reportMinutesBefore * 60000;
  return new Date(t.registrationClosesAt).getTime() > latest ? { ...t, registrationClosesAt: new Date(latest).toISOString() } : t;
}

const todayIso = () => iso(0);

export const spotsLeft = (t: JoinTournament) => Math.max(0, t.slotsTotal - t.slotsFilled);
export const isClosed = (t: JoinTournament, now = Date.now()) => new Date(t.registrationClosesAt).getTime() <= now;

/** Organiser tournaments open on their own public page (src/screens/organise/PublicTournamentScreen). */
export const isOrganiserTournamentId = (id: string) => id.startsWith('trn_');

/** A tournament published by a verified organisation (Organise module), in the Explore shape. */
const LEVEL: Record<string, Level> = { 'All levels': 'All levels', Beginner: 'Beginner friendly', Intermediate: 'Intermediate+', Advanced: 'Intermediate+' };
function fromOrganiser(t: PublishedTournament, today: string): JoinTournament {
  const at = t.venue?.location;
  return {
    id: t.id,
    name: t.name,
    sport: t.sport,
    organiser: { name: t.orgName, verified: true },
    startDate: t.startDate,
    endDate: t.endDate === t.startDate ? undefined : t.endDate,
    startTime: '07:00',
    reportMinutesBefore: 30,
    venue: { name: t.venue?.name ?? 'Venue to be announced', area: t.venue?.area ?? 'Kerala', ...(at ?? { ...AREA_CENTRES.Kaloor, approx: true }) },
    format: t.format,
    entryMode: t.mode === 'individual' ? 'solo' : t.mode,
    squadMin: Math.min(t.teamSize, t.squadSize),
    squadMax: t.squadSize,
    fee: t.fee,
    feeUnit: t.feeUnit,
    slotsTotal: t.maxTeams,
    slotsFilled: t.entriesCount,
    prizePool: t.prizePool,
    prizeSplit: t.prizeSplit,
    level: LEVEL[t.skill] ?? 'Open',
    registrationClosesAt: new Date(`${t.regClose}T23:59:00`).toISOString(),
    opensOn: t.regOpen > today ? t.regOpen : undefined,
    featured: false,
    rules: t.rules,
    registeredPreview: t.preview.map((initials) => ({ initials, color: '#0B1633' })),
  };
}
/** Every tournament an organiser published (and MM approved), also before registration opens. One request serves calls made together. */
let asking: Promise<PublishedTournament[]> | null = null;
async function allTournaments(): Promise<JoinTournament[]> {
  const today = todayIso();
  asking ??= organise.publishedTournaments().finally(() => {
    asking = null;
  });
  return (await asking)
    .filter((t) => isActiveSport(t.sport))
    .map((t) => fromOrganiser(t, today))
    .map(closeBeforeStart);
}

// ── endpoints ──────────────────────────────────────────────────────────────
/** TODO(api): GET /tournaments?lat&lng&rangeKm&dateFrom&dateTo&sport&q&filters&sort&page */
export async function listTournaments(p: ListParams): Promise<ListResult> {
  const q = p.q?.trim().toLowerCase();
  const f = p.filters ?? {};
  const all = (await allTournaments()).map((t) => ({ ...t, distanceKm: haversineKm(p, t.venue) })).filter(
    (t) =>
      spotsLeft(t) > 0 && // full tournaments are hidden (no waitlist yet)
      !isClosed(t) &&
      (t.venue.approx || t.distanceKm <= p.rangeKm) &&
      (!p.dateFrom || t.startDate >= p.dateFrom) &&
      (!p.dateTo || t.startDate <= p.dateTo) &&
      (!p.sport || t.sport === p.sport) &&
      (!q || [t.name, t.sport, t.organiser.name, t.venue.name, t.venue.area].some((s) => s.toLowerCase().includes(q))) &&
      (!f.prize20k || t.prizePool >= 20000) &&
      (f.maxFee === undefined || t.fee <= f.maxFee) &&
      (!f.level || t.level === f.level || (f.level === 'Beginner friendly' && t.level === 'All levels')) &&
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
  const t = (await allTournaments().catch(() => [] as JoinTournament[])).find((x) => x.id === id);
  if (!t) return null;
  return { ...t, distanceKm: from ? haversineKm(from, t.venue) : 0 };
}

/** TODO(api): GET /me/teams?sport */
export async function getMyTeams(sport: string): Promise<MyTeam[]> {
  void sport;
  return [];
}

/** TODO(api): POST /teams → the captain is the only player until invites are accepted. */
export async function createTeam(input: { name: string; sport: string }): Promise<MyTeam & { inviteLink: string }> {
  void input;
  throw new NotConnectedError();
}

/** TODO(api): GET /players/search?q (public profiles only). */
export async function searchPartners(q: string): Promise<Partner[]> {
  void q;
  return [];
}

/** TODO(api): GET /tournaments/:id/quote?mode — fees are always decided by the server. */
export async function getQuote(t: JoinTournament, mode: RegisterInput['mode']): Promise<Quote> {
  void t;
  void mode;
  throw new NotConnectedError();
}

/** TODO(api): POST /registrations → holds a slot and returns a payment order (SlotTakenError when full). */
export async function registerTournament(input: RegisterInput): Promise<{ registrationId: string; paymentOrder: PaymentOrder }> {
  void input;
  throw new NotConnectedError();
}

export type PaymentOutcome = 'success' | 'cancelled' | 'failed';

/**
 * TODO(payments): open the payment provider checkout (e.g. Razorpay) with the
 * server order. Never collect or store card details in the app.
 */
export async function startPayment(order: PaymentOrder): Promise<PaymentOutcome> {
  void order;
  throw new NotConnectedError();
}

/** TODO(api): POST /registrations/:id/confirm with the provider's payment id + signature. */
export async function confirmPayment(registrationId: string): Promise<Registration> {
  void registrationId;
  throw new NotConnectedError();
}

/** TODO(api): GET /registrations/:id */
export async function getRegistration(registrationId: string): Promise<Registration | null> {
  void registrationId;
  return null;
}

/** TODO(notifications): schedule local reminders 24 h and 2 h before the report time (expo-notifications). */
export async function scheduleReminders(t: JoinTournament): Promise<void> {
  void t;
}

/** TODO(api): GET /me/registrations?status=upcoming — soonest first. */
export async function myUpcoming(from?: LatLng): Promise<UpcomingEntry[]> {
  void from;
  return [];
}

/** TODO(api): GET /me/registrations?status=completed&page — newest first. Also feeds the Sports Passport. */
export async function myCompleted(page = 0, pageSize = 10): Promise<{ items: CompletedEntry[]; hasMore: boolean; stats: { played: number; titles: number; podiums: number; won: number } }> {
  void page;
  void pageSize;
  return { items: [], hasMore: false, stats: { played: 0, titles: 0, podiums: 0, won: 0 } };
}
