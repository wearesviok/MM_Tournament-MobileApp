import { tournamentApi, usersApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import type { Area } from '@/data/types';
import { isActiveSport } from '@/data/types';
import type { PublishedTournament } from '@/organise/types';
import { organise } from '@/services/organise';
import { NotConnectedError } from './notConnected';
import { openCheckout } from './razorpay';
import type { CheckoutOptions, CheckoutProof } from './razorpay.types';

/**
 * Join-a-tournament service. Tournaments come from mm-tournaments-backend, plus the ones published through
 * Organise. Entries register on the server; paying goes through Razorpay (or the server’s test gateway).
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
  /** Where the organiser has moved it to; absent for Organise tournaments. */
  phase?: 'registration_open' | 'registration_closed' | 'live' | 'completed' | 'cancelled';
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
/** `amount` is in rupees; Razorpay also sends its key id and the amount in paise. */
export type PaymentOrder = { provider: string; orderId: string; amount: number; amountPaise?: number; currency?: string; keyId?: string };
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
export const isClosed = (t: JoinTournament, now = Date.now()) =>
  (t.phase !== undefined && t.phase !== 'registration_open') || new Date(t.registrationClosesAt).getTime() <= now;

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

/** As mm-tournaments-backend sends it: the app's own shape, but a venue may be missing its name or place on the map. */
type ApiTournament = Omit<JoinTournament, 'venue'> & { venue: { name: string; area: string; lat: number | null; lng: number | null } };
const PAGE_MAX = 50; // the most the server sends at once
const MAX_PAGES = 10;

function fromApi({ venue: v, ...t }: ApiTournament): JoinTournament {
  const at = v.lat !== null && v.lng !== null ? { lat: v.lat, lng: v.lng } : { ...AREA_CENTRES.Kaloor, approx: true };
  return closeBeforeStart({ ...t, venue: { name: v.name || 'Venue to be announced', area: v.area || 'Kerala', ...at } });
}

async function fromServer(): Promise<JoinTournament[]> {
  const out: JoinTournament[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const r = await tournamentApi.get<{ items: ApiTournament[]; hasMore: boolean }>('/tournaments', { query: { page, pageSize: PAGE_MAX } });
    out.push(...r.items.map(fromApi));
    if (!r.hasMore) break;
  }
  return out;
}

/** Tournaments organisers published (and MM approved), also before registration opens. None when Organise doesn't answer soon. */
const ORGANISE_WAIT_MS = 2000;
async function fromOrganise(): Promise<JoinTournament[]> {
  const today = todayIso();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<PublishedTournament[]>((resolve) => {
    timer = setTimeout(() => resolve([]), ORGANISE_WAIT_MS);
  });
  const rows = await Promise.race([organise.publishedTournaments().catch(() => []), late]);
  clearTimeout(timer);
  return rows.map((t) => fromOrganiser(t, today)).map(closeBeforeStart);
}

/** One round of requests serves calls made together. */
let asking: Promise<JoinTournament[]> | null = null;
async function allTournaments(): Promise<JoinTournament[]> {
  asking ??= Promise.all([fromServer(), fromOrganise()])
    .then((lists) => lists.flat().filter((t) => isActiveSport(t.sport)))
    .finally(() => {
      asking = null;
    });
  return asking;
}

/** One tournament from the tournament server; null when it has no such one. */
async function oneFromServer(id: string): Promise<JoinTournament | null> {
  try {
    return fromApi(await tournamentApi.get<ApiTournament>(`/tournaments/${encodeURIComponent(id)}`));
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

/** Which page a server tournament id opens: fixtures and results once it is being played. */
export async function pageFor(id: string): Promise<'hub' | 'join' | 'organiser'> {
  const t = await oneFromServer(id);
  if (!t) return 'organiser';
  return t.phase === 'live' || t.phase === 'completed' ? 'hub' : 'join';
}

// ── endpoints ──────────────────────────────────────────────────────────────
/** Filtered and sorted here, so Organise tournaments and the server's follow the same rules. */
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

export async function getTournament(id: string, from?: LatLng): Promise<JoinTournamentItem | null> {
  const t = await oneFromServer(id).catch(() => null);
  if (!t) return null;
  return { ...t, distanceKm: from ? haversineKm(from, t.venue) : 0 };
}

export const getMyTeams = (sport: string) => tournamentApi.get<MyTeam[]>('/me/teams', { query: { sport } });

/** The captain is the only player until invites are accepted. */
export const createTeam = (input: { name: string; sport: string }) => tournamentApi.post<MyTeam & { inviteLink: string }>('/teams', input);

/** Players by name or MM ID. The server never gives out phone numbers, so the MM ID is shown in their place. */
export async function searchPartners(q: string): Promise<Partner[]> {
  if (q.trim().length < 2) return [];
  const found = await usersApi.get<{ id: string; mmId: string; displayName: string; initials: string }[]>('/users/search', { query: { q: q.trim() } });
  return found.map((u) => ({ id: u.id, name: u.displayName, initials: u.initials, phoneMasked: u.mmId }));
}

/** Fees are always decided by the server. */
export const getQuote = (t: JoinTournament, mode: RegisterInput['mode']) => tournamentApi.get<Quote>(`/tournaments/${encodeURIComponent(t.id)}/quote`, { query: { mode } });

/**
 * Enters the tournament. A free entry is confirmed at once (`paymentOrder` null). Paying isn't connected yet, so an
 * entry with a fee is refused here, before the server holds a place for it.
 */
export async function registerTournament(input: RegisterInput): Promise<{ registrationId: string; paymentOrder: PaymentOrder | null }> {
  try {
    const r = await tournamentApi.post<{ registrationId: string; paymentOrder: PaymentOrder | null }>('/registrations', input);
    // A gateway this app can't open: give the held place straight back.
    if (r.paymentOrder && !['test', 'razorpay'].includes(r.paymentOrder.provider)) {
      await releaseHold(r.registrationId);
      throw new NotConnectedError();
    }
    return { registrationId: r.registrationId, paymentOrder: r.paymentOrder };
  } catch (e) {
    if (isApiError(e) && e.code === 'SLOT_TAKEN') throw new SlotTakenError();
    if (isApiError(e) && e.code === 'REGISTRATION_CLOSED') throw new RegistrationClosedError();
    throw e;
  }
}

export type PaymentOutcome = 'success' | 'cancelled' | 'failed';

/** What Razorpay returned for each order, until the server has confirmed it. */
const proofs = new Map<string, CheckoutProof>();

/**
 * The test gateway moves no money (the server refuses it in production), so there is nothing to show. Razorpay opens
 * its own checkout: card and UPI details are never typed into the app.
 */
export async function startPayment(order: PaymentOrder | null, payer?: CheckoutOptions['prefill']): Promise<PaymentOutcome> {
  if (!order || order.provider === 'test') return 'success';
  if (order.provider !== 'razorpay' || !order.keyId || !order.amountPaise) throw new NotConnectedError();
  const proof = await openCheckout({ key: order.keyId, order_id: order.orderId, amount: order.amountPaise, currency: order.currency ?? 'INR', name: 'Mera Maidaan', theme: { color: '#071B49' }, prefill: payer });
  if (!proof) return 'cancelled';
  proofs.set(order.orderId, proof);
  return 'success';
}

export async function confirmPayment(registrationId: string, order?: PaymentOrder | null): Promise<Registration> {
  if (order) {
    const p = proofs.get(order.orderId);
    const body = order.provider === 'test' ? { testOutcome: 'success' } : p && { razorpayOrderId: p.razorpay_order_id, razorpayPaymentId: p.razorpay_payment_id, razorpaySignature: p.razorpay_signature };
    if (body) return tournamentApi.post<Registration>(`/registrations/${encodeURIComponent(registrationId)}/confirm`, body);
  }
  const reg = await getRegistration(registrationId);
  if (!reg) throw new NotConnectedError();
  return reg;
}

/** Gives back the place held for an entry that wasn't paid, so the player can try again. */
export const releaseHold = (registrationId: string) => tournamentApi.post(`/registrations/${encodeURIComponent(registrationId)}/cancel`).catch(() => {});

type ApiEntry = Registration & { tournament: ApiTournament };
const upcomingFromServer = (from?: LatLng) => tournamentApi.get<ApiEntry[]>('/me/registrations', { query: { status: 'upcoming', lat: from?.lat, lng: from?.lng } });

/** The server has no single-registration read: it is among my upcoming ones. */
export async function getRegistration(registrationId: string): Promise<Registration | null> {
  const found = (await upcomingFromServer()).find((r) => r.registrationId === registrationId);
  if (!found) return null;
  const { tournament: _, ...registration } = found;
  return registration;
}

/** TODO(notifications): schedule local reminders 24 h and 2 h before the report time (expo-notifications). */
export async function scheduleReminders(t: JoinTournament): Promise<void> {
  void t;
}

/** My live entries, soonest first. */
export async function myUpcoming(from?: LatLng): Promise<UpcomingEntry[]> {
  return (await upcomingFromServer(from)).map(({ tournament, ...r }) => {
    const t = fromApi(tournament);
    return { ...r, tournament: { ...t, distanceKm: from ? haversineKm(from, t.venue) : 0 } };
  });
}

/** Newest first. Also feeds the Sports Passport. */
export const myCompleted = (page = 0, pageSize = 10) =>
  tournamentApi.get<{ items: CompletedEntry[]; hasMore: boolean; stats: { played: number; titles: number; podiums: number; won: number } }>('/me/registrations', {
    query: { status: 'completed', page, pageSize },
  });
