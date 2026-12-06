import type {
  Area,
  Coach,
  Ground,
  Group,
  HomeStats,
  Highlight,
  HomeFeed,
  Match,
  MatchStatus,
  PublicPlayer,
  Sport,
  Team,
  Tournament,
} from './types';

export type TournamentQuery = {
  sport?: Sport;
  area?: Area;
  search?: string;
};

export type MatchQuery = {
  sport?: Sport;
  status?: MatchStatus;
  tournamentId?: string;
};

/**
 * The only contract screens depend on. Phase 1: `mockDataService`.
 * Phase 2: a Supabase/API implementation of the same interface; screens stay unchanged.
 *
 * All methods return GUEST-SAFE data: unapproved/private clips, private profiles
 * and personal contact fields are filtered server-side, never in the UI.
 */
export type DataFeatures = { groups: boolean; highlights: boolean; grounds: boolean; coaches: boolean };

export interface DataService {
  /** Which optional sections have a backend. Screens hide a section whose flag is false. */
  features: DataFeatures;
  getHomeFeed(area: Area): Promise<HomeFeed>;
  listTournaments(q?: TournamentQuery): Promise<Tournament[]>;
  getTournament(id: string): Promise<Tournament | null>;
  listMatches(q?: MatchQuery): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  listGrounds(area?: Area): Promise<Ground[]>;
  getGround(id: string): Promise<Ground | null>;
  listHighlights(sport?: Sport): Promise<Highlight[]>;
  listCoaches(): Promise<Coach[]>;
  /** Action-card meta counts. STUB: counts are DEV-only samples; min fee is derived from tournaments. */
  getHomeStats(area: Area): Promise<HomeStats>;
  /** Clubs and communities. STUB: no backend endpoint yet (sample data in __DEV__ only). */
  listGroups(area?: Area): Promise<Group[]>;
  getPlayer(id: string): Promise<PublicPlayer | null>;
  getTeam(id: string): Team;
}

/** Thrown when the device is offline (phase 2: from fetch/NetInfo). */
export class OfflineError extends Error {
  constructor() {
    super('offline');
    this.name = 'OfflineError';
  }
}
