import type { Area } from '@/data/types';

/** Join-a-tournament domain types, shared by the mock and API services and the screens. */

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
/** A searchable doubles partner. Never carries a phone number. */
export type Partner = { id: string; name: string; initials: string; detail: string };
export type Quote = { lines: { label: string; amount: number }[]; total: number };
/** Server payment order. `amount` is in rupees. The mock leaves `provider` unset. */
export type PaymentOrder = { orderId: string; amount: number; provider?: 'test' | 'razorpay' };
export type RegisterInput = { tournamentId: string; mode: 'team' | 'solo' | 'singles' | 'doubles'; teamId?: string; partnerId?: string };
/** `payment-pending`: an unpaid hold (a checkout that didn't finish, or a waitlist offer) the player can still pay. */
export type RegStatus = 'payment-pending' | 'confirmed' | 'squad-short' | 'partner-pending' | 'waitlisted' | 'cancelled';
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
  /** payment-pending only: when the hold (or waitlist offer) lapses, ISO datetime. */
  holdExpiresAt?: string | null;
  /** payment-pending only: the open order to pay. Missing while the server is still creating it. */
  paymentOrder?: PaymentOrder | null;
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
/** `partnerInvite`: someone named this player as their doubles partner and is waiting for an Accept. */
export type UpcomingEntry = Registration & { tournament: JoinTournamentItem; partnerInvite: boolean };

export class SlotTakenError extends Error {
  constructor() {
    super('Sorry, this filled up');
  }
}

/** Payment went through but the server did not return a confirmed-type registration (e.g. still payment-pending). */
export class RegistrationNotConfirmedError extends Error {
  status: string;
  constructor(status: string) {
    super("Payment received, but your entry isn't confirmed yet. Check My Tournaments in a minute.");
    this.name = 'RegistrationNotConfirmedError';
    this.status = status;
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

export type PaymentOutcome = 'success' | 'cancelled' | 'failed';
/** Proof sent to POST /registrations/{id}/confirm. Only the test gateway exists today. */
export type PaymentProof = { testOutcome: 'success' };
/**
 * POST /registrations 201 body. `paymentOrder === null` means no payment step: a confirmed
 * `registration` is a free entry; any other status is a waitlist place.
 */
export type RegisterResult = { registrationId: string; registration: Registration | null; paymentOrder: PaymentOrder | null };
export type CompletedPage = { items: CompletedEntry[]; hasMore: boolean; stats: { played: number; titles: number; podiums: number; won: number } };
