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
  VideoStatus,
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
export interface DataService {
  getHomeFeed(area: Area): Promise<HomeFeed>;
  listTournaments(q?: TournamentQuery): Promise<Tournament[]>;
  getTournament(id: string): Promise<Tournament | null>;
  listMatches(q?: MatchQuery): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  listGrounds(area?: Area): Promise<Ground[]>;
  getGround(id: string): Promise<Ground | null>;
  listHighlights(sport?: Sport): Promise<Highlight[]>;
  getHighlight(id: string): Promise<Highlight | null>;
  listCoaches(): Promise<Coach[]>;
  /** Action-card meta counts. STUB: counts are DEV-only samples; min fee is derived from tournaments. */
  getHomeStats(area: Area): Promise<HomeStats>;
  /** Clubs and communities. STUB: no backend endpoint yet (sample data in __DEV__ only). */
  listGroups(area?: Area): Promise<Group[]>;
  getPlayer(id: string): Promise<PublicPlayer | null>;
  listPlayers(): Promise<PublicPlayer[]>;
  listTeams(): Promise<Team[]>;
  getTeam(id: string): Team;
}

/** What the management pages fill in for a video. The server adds the id, counts and publish date. */
export type VideoInput = Omit<Highlight, 'id' | 'views' | 'likes' | 'publishedAt' | 'status' | 'tag'>;

/**
 * Phase 2 contract for managing videos from the existing organiser / admin pages (not built yet, no screen uses it).
 * The server checks the role; visitors only ever see `published` videos through `DataService`.
 */
export interface VideoAdminService {
  listVideos(status?: VideoStatus): Promise<Highlight[]>;
  createVideo(input: VideoInput): Promise<Highlight>;
  updateVideo(id: string, patch: Partial<VideoInput>): Promise<Highlight>;
  /** Send for approval, approve and publish, or take down. */
  setStatus(id: string, status: VideoStatus): Promise<Highlight>;
  /** Live video link of a match; null removes it, and the app shows the scorecard again. */
  setLiveStream(matchId: string, url: string | null): Promise<void>;
}

/** Thrown when the device is offline (phase 2: from fetch/NetInfo). */
export class OfflineError extends Error {
  constructor() {
    super('offline');
    this.name = 'OfflineError';
  }
}
