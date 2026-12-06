import { USE_MOCKS } from '@/api/config';
import * as api from './challenges.api';
import type { Challenge, NewChallenge, OpponentState, RankedTeam } from './challenges.model';
import * as mock from './challenges.mock';
import type { LatLng, MyTeam } from './tournaments.model';

export * from './challenges.model';

/** Challenges service. Mock mode (EXPO_PUBLIC_USE_MOCKS=1) keeps the design-phase data; otherwise the tournament backend. */
const impl = USE_MOCKS ? mock : api;

export type ResultReport = { outcome: 'win' | 'loss' | 'draw'; score?: string };

export const listChallenges = (): Promise<Challenge[]> => impl.listChallenges();
export const myHistory = (limit?: number): Promise<Challenge[]> => impl.myHistory(limit);
export const myActive = (): Promise<Challenge[]> => impl.myActive();
export const opponentStates = (): Promise<Record<string, OpponentState>> => impl.opponentStates();
export const teamDirectory = (centre?: LatLng): Promise<RankedTeam[]> => impl.teamDirectory(centre);
export const myTeams = (sport?: string): Promise<MyTeam[]> => impl.myTeams(sport);
/** Writes resolve null when the result has a status the app doesn't show; refetch the lists then. */
export const createChallenge = (input: NewChallenge): Promise<Challenge | null> => impl.createChallenge(input);
export const getChallenge = (id: string): Promise<Challenge | null> => impl.getChallenge(id);
export const acceptChallenge = (id: string): Promise<Challenge | null> => impl.acceptChallenge(id);
export const declineChallenge = (id: string): Promise<void> => impl.declineChallenge(id);
export const reportResult = (id: string, r: ResultReport): Promise<Challenge | null> => impl.reportResult(id, r);
export const getExploreTeam = (id: string, centre?: LatLng): Promise<RankedTeam | null> => impl.getExploreTeam(id, centre);
