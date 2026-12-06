import type { Ground, Team, Tournament } from './types';

export type TournamentRef = Pick<Tournament, 'id' | 'name' | 'shortName'>;
export type GroundRef = Pick<Ground, 'id' | 'name' | 'area'>;

/**
 * API mode: names the cards look up synchronously (team crest, tournament label, venue),
 * filled as API responses are mapped. Lives for the app session.
 */
export const refCache: { teams: Map<string, Team>; tournaments: Map<string, TournamentRef>; grounds: Map<string, GroundRef> } = {
  teams: new Map(),
  tournaments: new Map(),
  grounds: new Map(),
};
