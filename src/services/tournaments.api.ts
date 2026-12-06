import { tournamentApi, usersApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import {
  listQuery,
  registrationFromApi,
  tournamentItemFromApi,
  upcomingFromApi,
  type ApiRegistration,
  type ApiTournament,
  type ApiUpcoming,
} from '@/api/mappers/tournaments';
import { publicUserToPartner } from '@/api/mappers/users';
import type { PublicUser } from '@/api/types';
import { fetchMe } from './auth';
import {
  RegistrationNotConfirmedError,
  SlotTakenError,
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
} from './tournaments.model';

/** Join-a-tournament service against the tournament backend (mm-users for partner search). */

type ApiListResult = Omit<ListResult, 'items'> & { items: ApiTournament[] };
type ApiRegisterResult = { registrationId: string; registration: ApiRegistration | null; paymentOrder: PaymentOrder | null };

/** Registrations this session created, confirmed or read: the Registered screen's fallback when offline. */
const known = new Map<string, Registration>();

/** Forget per-player caches (own id, known registrations). Called on sign-out and when the session is lost. */
export function resetTournamentSession(): void {
  myId = null;
  known.clear();
}

export async function listTournaments(p: ListParams): Promise<ListResult> {
  const r = await tournamentApi.get<ApiListResult>('/tournaments', { query: listQuery(p) });
  return { ...r, items: r.items.map((t) => tournamentItemFromApi(t, p)) };
}

export async function getTournament(id: string, from?: LatLng): Promise<JoinTournamentItem | null> {
  try {
    const t = await tournamentApi.get<ApiTournament>(`/tournaments/${encodeURIComponent(id)}`, {
      query: { lat: from?.lat, lng: from?.lng },
    });
    return tournamentItemFromApi(t, from);
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

export async function getMyTeams(sport: string): Promise<MyTeam[]> {
  return tournamentApi.get<MyTeam[]>('/me/teams', { query: { sport } });
}

export async function createTeam(input: { name: string; sport: string; area?: string }): Promise<MyTeam & { inviteLink: string }> {
  return tournamentApi.post<MyTeam & { inviteLink: string }>('/teams', { name: input.name, sport: input.sport, area: input.area });
}

let myId: string | null = null;
async function ownId(): Promise<string | null> {
  if (myId) return myId;
  try {
    myId = (await fetchMe())?.id ?? null;
  } catch {
    return null; // offline etc.: show everyone rather than fail the search
  }
  return myId;
}

/** Public profiles from mm-users. Needs 2+ characters; never shows the signed-in player or any phone number. */
export async function searchPartners(q: string): Promise<Partner[]> {
  const term = q.trim();
  if (term.length < 2) return [];
  const [users, me] = await Promise.all([
    usersApi.get<PublicUser[]>('/users/search', { query: { q: term } }),
    ownId(),
  ]);
  return users.filter((u) => u.id !== me).map(publicUserToPartner);
}

/** The fee is always decided by the server. */
export async function getQuote(t: JoinTournament, mode: RegisterInput['mode']): Promise<Quote> {
  return tournamentApi.get<Quote>(`/tournaments/${encodeURIComponent(t.id)}/quote`, { query: { mode } });
}

export async function registerTournament(input: RegisterInput): Promise<RegisterResult> {
  const body: RegisterInput = { tournamentId: input.tournamentId, mode: input.mode };
  if (input.teamId) body.teamId = input.teamId;
  if (input.partnerId) body.partnerId = input.partnerId;
  try {
    const r = await tournamentApi.post<ApiRegisterResult>('/registrations', body);
    const registration = r.registration ? registrationFromApi(r.registration) : null;
    if (registration && registration.status !== 'payment-pending') known.set(r.registrationId, registration); // free entry or waitlist place
    return { registrationId: r.registrationId, registration, paymentOrder: r.paymentOrder ?? null };
  } catch (e) {
    if (isApiError(e, 'SLOT_TAKEN') && e.status === 409) throw new SlotTakenError();
    throw e;
  }
}

/** Real Razorpay checkout is out of scope; the test provider is handled by the UI (TestCheckoutSheet). */
export async function startPayment(order: PaymentOrder): Promise<PaymentOutcome> {
  console.warn(`startPayment: no checkout for provider "${order.provider ?? 'unknown'}"`);
  return 'failed';
}

export async function confirmPayment(registrationId: string, proof?: PaymentProof): Promise<Registration> {
  const r = await tournamentApi.post<ApiRegistration>(`/registrations/${encodeURIComponent(registrationId)}/confirm`, proof);
  const reg = registrationFromApi(r);
  if (!reg || reg.status === 'payment-pending') throw new RegistrationNotConfirmedError(r.status);
  known.set(registrationId, reg);
  return reg;
}

/** Give back an unpaid hold (checkout cancelled or failed). Best effort: the server also expires holds. */
export async function releaseRegistration(registrationId: string): Promise<void> {
  try {
    known.delete(registrationId);
    await tournamentApi.post(`/registrations/${encodeURIComponent(registrationId)}/cancel`);
  } catch {
    /* ignore */
  }
}

/** Accept a doubles partner invite. */
export async function acceptPartnerInvite(registrationId: string): Promise<Registration | null> {
  const r = await tournamentApi.post<ApiRegistration>(`/registrations/${encodeURIComponent(registrationId)}/partner-accept`);
  return registrationFromApi(r);
}

/** The fresh upcoming list wins (promotion, cancellation); this session's cached copy is only an offline fallback. */
export async function getRegistration(registrationId: string): Promise<Registration | null> {
  try {
    const found = (await myUpcoming()).find((e) => e.registrationId === registrationId) ?? null;
    if (found) known.set(registrationId, found);
    else known.delete(registrationId);
    return found;
  } catch (e) {
    const cached = known.get(registrationId);
    if (cached) return cached;
    throw e;
  }
}

/** TODO(notifications): schedule local reminders 24 h and 2 h before the report time (expo-notifications). */
export async function scheduleReminders(t: JoinTournament): Promise<void> {
  void t;
}

export async function myUpcoming(from?: LatLng): Promise<UpcomingEntry[]> {
  const list = await tournamentApi.get<ApiUpcoming[]>('/me/registrations', { query: { status: 'upcoming' } });
  return upcomingFromApi(list, from);
}

export async function myCompleted(page = 0, pageSize = 10): Promise<CompletedPage> {
  return tournamentApi.get<CompletedPage>('/me/registrations', { query: { status: 'completed', page, pageSize } });
}
