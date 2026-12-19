import type { DataService } from './DataService';
import { mockDataService } from './mockDataService';

/** SAMPLE DATA on this branch (`apiDataService` is the real one). The data behind Home, clubs and live scores. Screens import only `data`. */
export const data: DataService = mockDataService;

/** Names used by cards. */
export { groundById, tournamentById } from './mockDataService';

export { OfflineError } from './DataService';
export * from './types';
export { useAsync } from './useAsync';
export type { AsyncState } from './useAsync';
