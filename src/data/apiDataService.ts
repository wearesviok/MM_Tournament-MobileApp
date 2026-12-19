import { tournamentApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import { homeFeedFromApi, matchFromApi, type ApiHome, type ApiMatch } from '@/api/mappers/home';
import type { DataService } from './DataService';
import { emptyDataService } from './emptyDataService';
import { refCache } from './refCache';

/** Home's live + ads carousel and the match page come from mm-tournaments-backend. The rest is NOT CONNECTED YET. */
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

  getTeam: (id) => refCache.teams.get(id) ?? emptyDataService.getTeam(id),
};
