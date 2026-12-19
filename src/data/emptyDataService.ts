import type { DataService } from './DataService';
import type { Team } from './types';

const UNKNOWN_TEAM: Omit<Team, 'id'> = { name: 'TBD', shortName: 'TBD', color: '#A9B1C5' };

/**
 * Home, clubs and live scores are NOT CONNECTED YET: every list is empty and every lookup is null,
 * so the screens show their empty states. TODO(api): replace method by method with mm-tournaments-backend.
 */
export const emptyDataService: DataService = {
  getHomeFeed: async () => ({ live: [], promos: [], upcomingTournaments: [], nearYou: [], highlights: [], grounds: [] }),
  listTournaments: async () => [],
  getTournament: async () => null,
  listMatches: async () => [],
  getMatch: async () => null,
  listGrounds: async () => [],
  getGround: async () => null,
  listHighlights: async () => [],
  getHighlight: async () => null,
  listCoaches: async () => [],
  getHomeStats: async () => ({}),
  listGroups: async () => [],
  getPlayer: async () => null,
  listPlayers: async () => [],
  listTeams: async () => [],
  // A match card always needs two sides: an unknown team shows as "TBD".
  getTeam: (id) => ({ ...UNKNOWN_TEAM, id }),
};
