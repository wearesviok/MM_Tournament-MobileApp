import { USE_MOCKS } from '@/api/config';
import * as api from './tournaments.api';
import * as mock from './tournaments.mock';
import type {
  CompletedPage,
  JoinTournament,
  JoinTournamentItem,
  LatLng,
  ListParams,
  ListResult,
  MyTeam,
  Partner,
  PaymentOrder,
  PaymentOutcome,
  PaymentProof,
  Quote,
  RegisterInput,
  RegisterResult,
  Registration,
  UpcomingEntry,
} from './tournaments.model';

export * from './tournaments.model';

/** Join-a-tournament service. Mock mode (EXPO_PUBLIC_USE_MOCKS=1) keeps the design-phase data; otherwise the tournament backend. */
const impl = USE_MOCKS ? mock : api;

export const listTournaments = (p: ListParams): Promise<ListResult> => impl.listTournaments(p);
export const getTournament = (id: string, from?: LatLng): Promise<JoinTournamentItem | null> => impl.getTournament(id, from);
export const getMyTeams = (sport: string): Promise<MyTeam[]> => impl.getMyTeams(sport);
export const createTeam = (input: { name: string; sport: string; area?: string }): Promise<MyTeam & { inviteLink: string }> => impl.createTeam(input);
export const searchPartners = (q: string): Promise<Partner[]> => impl.searchPartners(q);
export const getQuote = (t: JoinTournament, mode: RegisterInput['mode']): Promise<Quote> => impl.getQuote(t, mode);
export const registerTournament = (input: RegisterInput): Promise<RegisterResult> => impl.registerTournament(input);
export const startPayment = (order: PaymentOrder): Promise<PaymentOutcome> => impl.startPayment(order);
export const confirmPayment = (registrationId: string, proof?: PaymentProof): Promise<Registration> => impl.confirmPayment(registrationId, proof);
export const releaseRegistration = (registrationId: string): Promise<void> => impl.releaseRegistration(registrationId);
export const acceptPartnerInvite = (registrationId: string): Promise<Registration | null> => impl.acceptPartnerInvite(registrationId);
export const getRegistration = (registrationId: string): Promise<Registration | null> => impl.getRegistration(registrationId);
export const scheduleReminders = (t: JoinTournament): Promise<void> => impl.scheduleReminders(t);
export const myUpcoming = (from?: LatLng): Promise<UpcomingEntry[]> => impl.myUpcoming(from);
export const myCompleted = (page?: number, pageSize?: number): Promise<CompletedPage> => impl.myCompleted(page, pageSize);
export const resetTournamentSession = (): void => impl.resetTournamentSession();
