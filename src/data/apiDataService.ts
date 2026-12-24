import { tournamentApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import { homeFeedFromApi, matchFromApi, type ApiHome, type ApiMatch } from '@/api/mappers/home';
import { tournamentFromApi, type ApiTournamentCard } from '@/api/mappers/tournament';
import type { DataService } from './DataService';
import type { Highlight } from './types';
import { emptyDataService } from './emptyDataService';
import { refCache } from './refCache';

/** The server writes a missing value as null; the app leaves it out. */
const highlightFromApi = (h: Highlight) => Object.fromEntries(Object.entries(h).filter(([, v]) => v !== null)) as Highlight;

/** Home, matches and tournament hubs come from mm-tournaments-backend. The rest is NOT CONNECTED YET. */
export const apiDataService: DataService = {
  ...emptyDataService,

  getHomeFeed: async (area) => homeFeedFromApi(await tournamentApi.get<ApiHome>('/home', { query: { area } })),

  async getMatch(id) {
    try {
      return matchFromApi(await tournamentApi.get<ApiMatch>(`/matches/${encodeURIComponent(id)}`));
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null;
      throw e;
    }
  },

  async getTournament(id) {
    try {
      return tournamentFromApi(await tournamentApi.get<ApiTournamentCard>(`/tournaments/${encodeURIComponent(id)}`));
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null;
      throw e;
    }
  },

  async listMatches(q) {
    const found = await tournamentApi.get<ApiMatch[]>('/matches', { query: { tournamentId: q?.tournamentId, status: q?.status } });
    return found.map(matchFromApi).filter((m) => m !== null).filter((m) => !q?.sport || m.sport === q.sport);
  },

  async getHomeStats(area) {
    const { stats } = await tournamentApi.get<ApiHome>('/home', { query: { area } });
    return Object.fromEntries(Object.entries(stats).filter(([, n]) => n !== null));
  },

  async listHighlights(sport) {
    const rows = await tournamentApi.get<Highlight[]>('/highlights', { query: { sport }, auth: 'optional' });
    return rows.map(highlightFromApi);
  },

  async getHighlight(id) {
    try {
      return highlightFromApi(await tournamentApi.get<Highlight>(`/highlights/${encodeURIComponent(id)}`, { auth: 'optional' }));
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null;
      throw e;
    }
  },

  getTeam: (id) => refCache.teams.get(id) ?? emptyDataService.getTeam(id),
};
