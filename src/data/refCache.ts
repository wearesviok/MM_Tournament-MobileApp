import type { Ground, Team, Tournament } from './types';

export type TournamentRef = Pick<Tournament, 'id' | 'name' | 'shortName'>;
export type GroundRef = Pick<Ground, 'id' | 'name' | 'area' | 'landmark'>;

/** Names the cards look up by id, filled as API responses are mapped. Lives for the app session. */
export const refCache = {
  teams: new Map<string, Team>(),
  tournaments: new Map<string, TournamentRef>(),
  grounds: new Map<string, GroundRef>(),
};
