import { refCache } from '@/data/refCache';
import { tournamentFromApi, type ApiTournamentCard } from '@/api/mappers/tournament';
import { isActiveSport, type Area, type HomeFeed, type HomePromo, type Match, type Team } from '@/data/types';

/** A match as mm-tournaments-backend sends it: teams, tournament and venue are inside it. */
export type ApiMatch = Omit<Match, 'sport' | 'result'> & {
  sport: string;
  result: string | null;
  home: Team;
  away: Team;
  tournament: { id: string; name: string; shortName: string };
  venue: { name: string; area: string };
};

/** An ad: unused fields are empty strings, and `colors` may be missing some or all of its colours. */
export type ApiPromo = Omit<HomePromo, 'colors' | 'tournamentId'> & { colors: Partial<HomePromo['colors']>; tournamentId: string | null };

export type ApiHome = { live: ApiMatch[]; promos: ApiPromo[]; upcomingTournaments: ApiTournamentCard[]; stats: Record<string, number | null> };

const BRAND_COLORS: HomePromo['colors'] = { bg: '#071B49', fg: '#FFFFFF', accent: '#D7FF00', accentFg: '#071B49' };

/** Backend match → app match (null for a sport the app doesn't show). Remembers the names the cards look up. */
export function matchFromApi(m: ApiMatch): Match | null {
  const { home, away, tournament, venue, sport, result, ...rest } = m;
  if (!isActiveSport(sport)) return null;
  refCache.teams.set(home.id, home);
  refCache.teams.set(away.id, away);
  refCache.tournaments.set(tournament.id, tournament);
  let groundId = m.groundId;
  if (venue.name) {
    groundId ||= `venue:${venue.name}`;
    refCache.grounds.set(groundId, { id: groundId, name: venue.name, area: venue.area as Area, landmark: venue.area });
  }
  return {
    ...rest,
    sport,
    groundId,
    result: result ?? undefined,
    // Football has no clock from the backend yet, so its card shows the half.
    live: rest.live ?? (m.score.kind === 'goals' && m.status === 'live' ? { keyStatus: m.statusText } : undefined),
  };
}

function promoFromApi(p: ApiPromo): HomePromo {
  return {
    ...p,
    colors: { ...BRAND_COLORS, ...p.colors },
    price: p.price || undefined,
    unit: p.unit || undefined,
    was: p.was || undefined,
    badge: p.badge || undefined,
    code: p.code || undefined,
    fact: p.fact || undefined,
    tournamentId: p.tournamentId || undefined,
  };
}

export function homeFeedFromApi(h: ApiHome): HomeFeed {
  return {
    live: h.live.map(matchFromApi).filter((m) => m !== null),
    promos: h.promos.map(promoFromApi),
    upcomingTournaments: h.upcomingTournaments.filter((t) => isActiveSport(t.sport)).map(tournamentFromApi),
    nearYou: [],
    highlights: [],
    grounds: [],
  };
}
