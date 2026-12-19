import { apiDataService } from './apiDataService';
import type { DataService } from './DataService';
import { refCache, type GroundRef, type TournamentRef } from './refCache';

/** The data behind Home, clubs and live scores. Screens import only `data`. */
export const data: DataService = apiDataService;

/** Names used by cards, known once a match that mentions them has loaded. */
export const groundById = (id: string): GroundRef | undefined => refCache.grounds.get(id);
export const tournamentById = (id: string): TournamentRef | undefined => refCache.tournaments.get(id);

export { OfflineError } from './DataService';
export * from './types';
export { useAsync } from './useAsync';
export type { AsyncState } from './useAsync';
