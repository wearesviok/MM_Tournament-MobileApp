import { tournamentApi, usersApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import { homeFromApi, matchFromApi, type ApiHome, type ApiMatch } from '@/api/mappers/home';
import { tokenStore } from '@/api/tokens';
import { AREA_CENTRES } from '@/services/tournaments.model';
import type { DataService } from './DataService';
import { refCache } from './refCache';
import type { Area, HomeFeed, HomeStats, Match } from './types';

const HOME_TTL_MS = 5000;
const home = new Map<Area, { at: number; p: Promise<{ feed: HomeFeed; stats: HomeStats }> }>();

/** One GET /home per area, shared by getHomeFeed + getHomeStats for 5 s. A failed request is not kept. */
function loadHome(area: Area) {
  const hit = home.get(area);
  if (hit && Date.now() - hit.at < HOME_TTL_MS) return hit.p;
  const c = AREA_CENTRES[area];
  const p = tournamentApi.get<ApiHome>('/home', { query: { area, lat: c?.lat, lng: c?.lng } }).then(homeFromApi);
  home.set(area, { at: Date.now(), p });
  p.catch(() => {
    if (home.get(area)?.p === p) home.delete(area);
  });
  return p;
}

async function unreadCount(): Promise<number | undefined> {
  if (!tokenStore.peekAccess()) return undefined;
  try {
    const r = await usersApi.get<{ unreadCount?: number }>('/me/notifications', { query: { limit: 1 } });
    return typeof r?.unreadCount === 'number' ? r.unreadCount : undefined;
  } catch {
    return undefined;
  }
}

/**
 * DataService against the tournament backend. Only Home (live, upcoming tournaments, promos, stats)
 * and matches have an API today; the other sections return empty and `features` hides them.
 */
export const apiDataService: DataService = {
  features: { groups: false, highlights: false, grounds: false, coaches: false },

  getHomeFeed: async (area) => (await loadHome(area)).feed,

  async getHomeStats(area) {
    const [{ stats }, unread] = await Promise.all([loadHome(area), unreadCount()]);
    return unread === undefined ? stats : { ...stats, unreadNotifications: unread };
  },

  // The Home `Tournament` type is only used by Home in API mode; the join flow has its own service.
  listTournaments: async () => [],
  getTournament: async () => null,

  async listMatches(q = {}) {
    const list = await tournamentApi.get<ApiMatch[]>('/matches', { query: { status: q.status, tournamentId: q.tournamentId } });
    return list
      .map(matchFromApi)
      .filter((m): m is Match => m !== null)
      .filter((m) => !q.sport || m.sport === q.sport);
  },

  async getMatch(id) {
    try {
      return matchFromApi(await tournamentApi.get<ApiMatch>(`/matches/${encodeURIComponent(id)}`));
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null;
      throw e;
    }
  },

  listGrounds: async () => [],
  getGround: async () => null,
  listHighlights: async () => [],
  listCoaches: async () => [],
  listGroups: async () => [],
  getPlayer: async () => null,

  getTeam: (id) => refCache.teams.get(id) ?? { id, name: 'TBD', shortName: 'TBD', color: '#A9B1C5' },
};
