import { refCache } from '@/data/refCache';
import type { Area, HomeFeed, HomePromo, HomeStats, Match, Sport, Team, Tournament } from '@/data/types';
import { isClosed, type JoinTournament } from '@/services/tournaments.model';
import { formatINR } from '@/utils/format';

const APP_SPORTS: readonly Sport[] = ['cricket', 'football', 'badminton', 'pickleball', 'basketball', 'volleyball', 'swimming', 'athletics', 'cycling'];

export const isAppSport = (s: string): s is Sport => (APP_SPORTS as readonly string[]).includes(s);

/** A match as the backend sends it: teams, tournament and venue inline; ids may be missing. */
export type ApiMatch = Omit<Match, 'sport' | 'homeTeamId' | 'awayTeamId' | 'groundId'> &
  Partial<Pick<Match, 'homeTeamId' | 'awayTeamId' | 'groundId'>> & {
    sport: string;
    home: Team;
    away: Team;
    tournament?: { id: string; name: string; shortName?: string };
    venue?: { name: string; area: string };
  };

export type ApiHome = {
  live: ApiMatch[];
  promos?: HomePromo[];
  upcomingTournaments: JoinTournament[];
  stats?: Omit<HomeStats, 'unreadNotifications' | 'isSample'>;
};

const venueKey = (name: string) => `venue:${name}`;

/** Backend match → app match (null for a sport the app doesn't show). Caches the names cards look up. */
export function matchFromApi(m: ApiMatch): Match | null {
  if (!isAppSport(m.sport)) return null;
  const { home, away, tournament, venue, ...rest } = m;
  refCache.teams.set(home.id, home);
  refCache.teams.set(away.id, away);
  if (tournament) refCache.tournaments.set(tournament.id, tournament);
  let groundId = m.groundId ?? '';
  if (venue) {
    groundId = m.groundId || venueKey(venue.name);
    refCache.grounds.set(groundId, { id: groundId, name: venue.name, area: venue.area as Area });
  }
  return {
    ...rest,
    sport: m.sport,
    homeTeamId: m.homeTeamId ?? home.id,
    awayTeamId: m.awayTeamId ?? away.id,
    tournamentId: m.tournamentId ?? tournament?.id,
    groundId,
  };
}

/** A join-flow tournament shown as a Home tournament card (null for a sport the app doesn't show). */
export function homeTournamentFromJoin(j: JoinTournament): Tournament | null {
  if (!isAppSport(j.sport)) return null;
  const groundId = venueKey(j.venue.name);
  const area = j.venue.area as Area;
  refCache.grounds.set(groundId, { id: groundId, name: j.venue.name, area });
  refCache.tournaments.set(j.id, { id: j.id, name: j.name });
  return {
    id: j.id,
    name: j.name,
    sport: j.sport,
    format: 'knockout',
    startDate: j.startDate,
    endDate: j.endDate ?? j.startDate,
    registrationCloses: j.registrationClosesAt,
    groundId,
    area,
    entryFee: j.fee,
    feeUnit: j.feeUnit,
    slotsTotal: j.slotsTotal,
    slotsFilled: j.slotsFilled,
    ageGroup: 'Open',
    participation: j.entryMode === 'both' ? 'solo' : j.entryMode,
    isMeraMaidaanRun: false,
    organiser: j.organiser.name,
    prizes: (j.prizeSplit ?? []).filter((n) => n > 0).map(formatINR),
    rules: j.rules ?? [],
    status: isClosed(j) ? 'registration-closed' : 'registration-open',
    teamIds: [],
  };
}

const notNull = <T>(x: T | null): x is T => x !== null;

/** GET /home → the Home feed and the action-card stats. Sections with no API yet stay empty. */
export function homeFromApi(h: ApiHome): { feed: HomeFeed; stats: HomeStats } {
  return {
    feed: {
      live: h.live.map(matchFromApi).filter(notNull),
      promos: (h.promos ?? []).filter((p) => !!p.colors && !!p.kind),
      upcomingTournaments: h.upcomingTournaments.map(homeTournamentFromJoin).filter(notNull),
      nearYou: [],
      highlights: [],
      grounds: [],
    },
    stats: { ...h.stats },
  };
}
