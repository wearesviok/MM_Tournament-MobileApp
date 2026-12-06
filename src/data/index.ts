import { USE_MOCKS } from '@/api/config';
import { apiDataService } from './apiDataService';
import type { DataService } from './DataService';
import * as mock from './mockDataService';
import { refCache, type GroundRef, type TournamentRef } from './refCache';

/** Screens import only `data`. Mock mode (EXPO_PUBLIC_USE_MOCKS=1) keeps the design-phase data. */
export const data: DataService = USE_MOCKS ? mock.mockDataService : apiDataService;

/** Synchronous name lookups for cards: the static mocks, or what API responses put in the cache. */
export const groundById = (id: string): GroundRef | undefined => (USE_MOCKS ? mock.groundById(id) : refCache.grounds.get(id));
export const tournamentById = (id: string): TournamentRef | undefined => (USE_MOCKS ? mock.tournamentById(id) : refCache.tournaments.get(id));

export { OfflineError } from './DataService';
export type { DataFeatures } from './DataService';
export { homeSections, type HomeSections } from './homeSections';
export * from './types';
export { useAsync } from './useAsync';
export type { AsyncState } from './useAsync';
