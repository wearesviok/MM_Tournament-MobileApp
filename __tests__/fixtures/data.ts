import { OfflineError, type DataService } from '@/data/DataService';
import { grounds } from '@/mocks/grounds';
import { highlights } from '@/mocks/highlights';
import { matches } from '@/mocks/matches';
import { coaches, players } from '@/mocks/people';
import { teamById, teams } from '@/mocks/teams';
import { tournaments } from '@/mocks/tournaments';

/**
 * Test stand-in for `@/data`, filled with made-up matches and teams:
 * `jest.mock('@/data', () => require('./fixtures/data'))`. Never imported by the app.
 */
const shown = () => highlights.filter((h) => h.status === 'published' && h.visibility === 'public');
const publicPlayers = () => players.filter((p) => p.visibility === 'public');
export const data: DataService = {
  getHomeFeed: async () => ({ live: [], promos: [], upcomingTournaments: [], nearYou: [], highlights: [], grounds: [] }),
  listTournaments: async () => tournaments,
  getTournament: async (id) => tournaments.find((t) => t.id === id) ?? null,
  listMatches: async (q = {}) => matches.filter((m) => (!q.sport || m.sport === q.sport) && (!q.status || m.status === q.status) && (!q.tournamentId || m.tournamentId === q.tournamentId)),
  getMatch: async (id) => matches.find((m) => m.id === id) ?? null,
  listGrounds: async () => grounds,
  getGround: async (id) => grounds.find((g) => g.id === id) ?? null,
  listHighlights: async (sport) => shown().filter((h) => !sport || h.sport === sport),
  getHighlight: async (id) => shown().find((h) => h.id === id) ?? null,
  listCoaches: async () => coaches,
  getHomeStats: async () => ({}),
  listGroups: async () => [],
  getPlayer: async (id) => publicPlayers().find((p) => p.id === id) ?? null,
  listPlayers: async () => publicPlayers(),
  listTeams: async () => teams,
  getTeam: (id) => teamById(id),
};
export const groundById = (id: string) => grounds.find((g) => g.id === id);
export const tournamentById = (id: string) => tournaments.find((t) => t.id === id);
export { OfflineError };
export * from '@/data/types';
export { useAsync } from '@/data/useAsync';
