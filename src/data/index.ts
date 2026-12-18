import type { DataService } from './DataService';
import { emptyDataService } from './emptyDataService';
import type { Ground, Tournament } from './types';

/** The data behind Home, clubs and live scores. Screens import only `data`. */
export const data: DataService = emptyDataService;

/** Names used by cards. TODO(api): put the ground / tournament name on the match and tournament responses instead. */
export const groundById = (id: string): Ground | undefined => {
  void id;
  return undefined;
};
export const tournamentById = (id: string): Tournament | undefined => {
  void id;
  return undefined;
};

export { OfflineError } from './DataService';
export * from './types';
export { useAsync } from './useAsync';
export type { AsyncState } from './useAsync';
