import type { Area } from '@/data/types';
import { NotConnectedError } from './notConnected';

/**
 * Join-a-tournament service. NOT CONNECTED YET: reads are empty and actions throw
 * `NotConnectedError`. TODO(api): replace each function body with the real endpoint;
 * screens only depend on these types and signatures.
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

export const spotsLeft = (t: JoinTournament) => Math.max(0, t.slotsTotal - t.slotsFilled);
export const isClosed = (t: JoinTournament, now = Date.now()) => new Date(t.registrationClosesAt).getTime() <= now;

// ── endpoints ──────────────────────────────────────────────────────────────
/** TODO(api): GET /tournaments?lat&lng&rangeKm&dateFrom&dateTo&sport&q&filters&sort&page */
export async function listTournaments(p: ListParams): Promise<ListResult> {
  return { items: [], total: 0, todayCount: 0, venueCount: 0, hasMore: false, page: p.page ?? 0 };
}

/** TODO(api): GET /tournaments/:id */
export async function getTournament(id: string, from?: LatLng): Promise<JoinTournamentItem | null> {
  void id;
  void from;
  return null;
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
