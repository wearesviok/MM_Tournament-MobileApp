import type { SkillLevel } from '@/components/ui/SkillLevel';
import { GROUNDS } from './challenges';
import { haversineKm, type LatLng } from './tournaments';

/**
 * Team challenges (owner spec, Dec 2026). DESIGN PHASE: typed mock with fake latency.
 * TODO(api):
 *   GET  /me/teams                               → the player's teams (one per sport)
 *   GET  /teams/:id/challenges?limit=10           → latest team challenges + total
 *   GET  /rankings/teams?sport&withinKm&season&level&lat&lng
 *   POST /teams/:id/challenges { opponentId, date, time, groundId }   · DELETE (undo)
 *
 * Challenge points come only from VERIFIED results: a team challenge counts for
 * points and the Sports Passport after BOTH captains sign off the result.
 */

export type TeamStatus = 'waiting' | 'upcoming' | 'won' | 'lost' | 'draw';
export type MyTeamInfo = { id: string; name: string; short: string; initials: string; sport: string };
export type TeamChallengeRow = {
  id: string;
  opponent: { id: string; name: string; short: string; initials: string };
  sport: string;
  status: TeamStatus;
  date: string; // yyyy-mm-dd
  time: string; // "07:00"
  groundId: string;
  /** Past only, e.g. "Won by 22 runs". */
  result?: string;
  /** Past only: challenge points gained / lost (after both captains signed off). */
  points?: number;
  /** Set on challenges sent from the app: they stay at the very top (newest first). */
  sentAt?: number;
};
export type RankedTeamRow = {
  id: string;
  name: string;
  short: string;
  initials: string;
  sport: string;
  level: SkillLevel;
  points: number;
  w: number;
  l: number;
  rank: number;
  distanceKm?: number;
  mine: boolean;
};
export type WithinKm = 5 | 10 | 25 | null;
export type Season = 'season' | 'all';
export type RankFilters = { withinKm: WithinKm; season: Season; level: SkillLevel | null };
export const DEFAULT_FILTERS: RankFilters = { withinKm: 10, season: 'season', level: null };

const DAY = 86400000;
const iso = (days: number) => {
  const d = new Date(Date.now() + days * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const wait = (ms = 300) => new Promise<void>((r) => setTimeout(r, ms + Math.random() * 120));
const SAMPLE = __DEV__;

/** The player's team per sport (sample). */
const MY_TEAMS: Record<string, MyTeamInfo> = {
  cricket: { id: 'team-strikers', name: 'Kakkanad Strikers', short: 'Strikers', initials: 'KS', sport: 'cricket' },
  football: { id: 'team-vyttila-fc', name: 'Vyttila FC', short: 'Vyttila FC', initials: 'VF', sport: 'football' },
};

const opp = (id: string, name: string, short: string, initials: string) => ({ id, name, short, initials });
const EAGLES = opp('xt-edp-eagles', 'Edappally Eagles', 'Eagles', 'EE');
const TECHIES = opp('xt-infopark-xi', 'InfoPark Techies XI', 'Techies XI', 'IT');
const KNIGHTS = opp('xt-kochi-knights', 'Kochi Knights', 'Knights', 'KK');
const WARRIORS = opp('xt-warriors-cc', 'Warriors CC', 'Warriors', 'WC');
const TUSKERS = opp('xt-trp-tuskers', 'Thrippunithura Tuskers', 'Tuskers', 'TT');
const PANTHERS = opp('xt-aluva-panthers', 'Aluva Panthers', 'Panthers', 'AP');

/** Kakkanad Strikers' team challenges (14 in total; the page shows the latest 10). */
let HISTORY: TeamChallengeRow[] = [
  { id: 'tc-1', opponent: KNIGHTS, sport: 'cricket', status: 'upcoming', date: iso(3), time: '16:30', groundId: 'kaloor' },
  { id: 'tc-2', opponent: WARRIORS, sport: 'cricket', status: 'waiting', date: iso(6), time: '07:00', groundId: 'vyttila' },
  { id: 'tc-3', opponent: TECHIES, sport: 'cricket', status: 'won', date: iso(-3), time: '07:00', groundId: 'maidaan', result: 'Won by 22 runs', points: 24 },
  { id: 'tc-4', opponent: EAGLES, sport: 'cricket', status: 'lost', date: iso(-10), time: '07:00', groundId: 'vyttila', result: 'Lost by 5 wickets', points: -12 },
  { id: 'tc-5', opponent: TUSKERS, sport: 'cricket', status: 'won', date: iso(-17), time: '16:00', groundId: 'kaloor', result: 'Won by 56 runs', points: 18 },
  { id: 'tc-6', opponent: PANTHERS, sport: 'cricket', status: 'draw', date: iso(-24), time: '07:00', groundId: 'palari', result: 'Tied on 132', points: 4 },
  { id: 'tc-7', opponent: KNIGHTS, sport: 'cricket', status: 'won', date: iso(-31), time: '07:00', groundId: 'kaloor', result: 'Won by 3 wickets', points: 20 },
  { id: 'tc-8', opponent: WARRIORS, sport: 'cricket', status: 'lost', date: iso(-38), time: '16:30', groundId: 'vyttila', result: 'Lost by 14 runs', points: -10 },
  { id: 'tc-9', opponent: EAGLES, sport: 'cricket', status: 'lost', date: iso(-45), time: '07:00', groundId: 'edappally', result: 'Lost by 31 runs', points: -14 },
  { id: 'tc-10', opponent: TECHIES, sport: 'cricket', status: 'won', date: iso(-52), time: '07:00', groundId: 'maidaan', result: 'Won by 7 wickets', points: 22 },
  { id: 'tc-11', opponent: TUSKERS, sport: 'cricket', status: 'won', date: iso(-59), time: '16:00', groundId: 'kaloor', result: 'Won by 40 runs', points: 16 },
  { id: 'tc-12', opponent: PANTHERS, sport: 'cricket', status: 'lost', date: iso(-66), time: '07:00', groundId: 'palari', result: 'Lost by 2 wickets', points: -8 },
  { id: 'tc-13', opponent: KNIGHTS, sport: 'cricket', status: 'won', date: iso(-73), time: '07:00', groundId: 'kaloor', result: 'Won by 9 runs', points: 14 },
  { id: 'tc-14', opponent: WARRIORS, sport: 'cricket', status: 'draw', date: iso(-80), time: '16:30', groundId: 'vyttila', result: 'No result (rain)', points: 0 },
];

type Seed = Omit<RankedTeamRow, 'rank' | 'distanceKm' | 'mine' | 'sport'> & { lat: number; lng: number; allPoints: number };
const t = (
  id: string,
  name: string,
  short: string,
  initials: string,
  level: SkillLevel,
  points: number,
  allPoints: number,
  w: number,
  l: number,
  lat: number,
  lng: number,
): Seed => ({
  id,
  name,
  short,
  initials,
  level,
  points,
  allPoints,
  w,
  l,
  lat,
  lng,
});
/** Ranking seeds per sport: season points, all-time points, record, home ground. */
const RANKING: Record<string, Seed[]> = {
  cricket: [
    t('xt-edp-eagles', 'Edappally Eagles', 'Eagles', 'EE', 'advanced', 1240, 3880, 14, 3, 10.0261, 76.3083),
    t('xt-infopark-xi', 'InfoPark Techies XI', 'Techies XI', 'IT', 'advanced', 1180, 3120, 13, 4, 10.0105, 76.364),
    t('xt-kochi-knights', 'Kochi Knights', 'Knights', 'KK', 'intermediate', 1105, 3410, 12, 5, 9.9972, 76.2997),
    t('team-strikers', 'Kakkanad Strikers', 'Strikers', 'KS', 'intermediate', 1060, 2790, 11, 6, 10.0159, 76.3419),
    t('xt-warriors-cc', 'Warriors CC', 'Warriors', 'WC', 'advanced', 990, 3550, 10, 6, 9.9673, 76.3184),
    t('xt-aluva-panthers', 'Aluva Panthers', 'Panthers', 'AP', 'intermediate', 930, 2210, 9, 7, 10.1076, 76.3516),
    t('xt-trp-tuskers', 'Thrippunithura Tuskers', 'Tuskers', 'TT', 'beginner', 860, 1980, 8, 8, 9.9439, 76.3482),
    t('xt-fort-mariners', 'Fort Kochi Mariners', 'Mariners', 'FM', 'beginner', 790, 2650, 6, 9, 9.9658, 76.2421),
  ],
  football: [
    t('xt-blue-waves', 'Kochi Blue Waves FC', 'Blue Waves', 'BW', 'intermediate', 1210, 2930, 13, 3, 10.02, 76.35),
    t('xt-marine-utd', 'Marine Drive United', 'Marine Utd', 'MU', 'advanced', 1150, 3600, 12, 4, 9.9822, 76.2756),
    t('team-vyttila-fc', 'Vyttila FC', 'Vyttila FC', 'VF', 'intermediate', 1020, 2400, 10, 5, 9.9673, 76.3184),
    t('xt-kaloor-xi', 'Kaloor Stadium XI', 'Kaloor XI', 'KX', 'intermediate', 960, 2880, 9, 6, 9.9972, 76.2997),
    t('xt-edp-city', 'Edappally City FC', 'Edappally City', 'EC', 'beginner', 870, 1700, 7, 8, 10.0261, 76.3083),
  ],
  volleyball: [
    t('xt-fk-spikers', 'Fort Kochi Beach Spikers', 'Spikers', 'FS', 'advanced', 1130, 3020, 12, 2, 9.9658, 76.2421),
    t('xt-kkd-smash', 'Kakkanad Smash VC', 'Smash VC', 'SV', 'intermediate', 1010, 2210, 10, 5, 10.0159, 76.3419),
    t('xt-vyt-blockers', 'Vyttila Blockers', 'Blockers', 'VB', 'beginner', 880, 1490, 8, 7, 9.9673, 76.3184),
  ],
  kabaddi: [
    t('xt-raiders', 'Thrikkakara Raiders', 'Raiders', 'TR', 'intermediate', 1090, 2760, 11, 4, 10.019, 76.346),
    t('xt-kaloor-lions', 'Kaloor Lions', 'Lions', 'KL', 'advanced', 1040, 3300, 10, 4, 9.9972, 76.2997),
    t('xt-aluva-bulls', 'Aluva Bulls', 'Bulls', 'AB', 'beginner', 820, 1600, 7, 8, 10.1076, 76.3516),
  ],
  basketball: [
    t('xt-hoops', 'Palarivattom Hoops', 'Hoops', 'PH', 'beginner', 940, 1810, 9, 5, 10.001, 76.306),
    t('xt-kaloor-dunk', 'Kaloor Dunk Squad', 'Dunk Squad', 'DS', 'intermediate', 900, 2050, 8, 6, 9.9972, 76.2997),
  ],
};
export const RANKED_SPORTS = Object.keys(RANKING);

/** Season points by default; "all" ranks on all-time points. Ties: more wins, then name. */
export function rankTeams(seeds: Seed[], sport: string, f: RankFilters, centre: LatLng | undefined, myTeamId: string | undefined): RankedTeamRow[] {
  return seeds
    .map((s) => ({ s, km: centre ? haversineKm(centre, s) : undefined }))
    .filter(({ s, km }) => (f.withinKm === null || km === undefined || km <= f.withinKm || s.id === myTeamId) && (!f.level || s.level === f.level || s.id === myTeamId))
    .map(({ s, km }) => ({ s, km, pts: f.season === 'all' ? s.allPoints : s.points }))
    .sort((a, b) => b.pts - a.pts || b.s.w - a.s.w || a.s.name.localeCompare(b.s.name))
    .map(({ s, km, pts }, i) => ({
      id: s.id,
      name: s.name,
      short: s.short,
      initials: s.initials,
      sport,
      level: s.level,
      points: pts,
      w: s.w,
      l: s.l,
      rank: i + 1,
      distanceKm: km,
      mine: s.id === myTeamId,
    }));
}

/** The player's team in a sport (undefined when they have none). */
export async function myTeamFor(sport: string): Promise<MyTeamInfo | undefined> {
  await wait(80);
  return SAMPLE ? MY_TEAMS[sport] : undefined;
}

/** Just-sent first (newest first), then upcoming / waiting (soonest first), then past results (newest first). */
export function orderChallenges(rows: TeamChallengeRow[]): TeamChallengeRow[] {
  const ahead = rows.filter((r) => r.status === 'waiting' || r.status === 'upcoming').sort((a, b) => (b.sentAt ?? 0) - (a.sentAt ?? 0) || a.date.localeCompare(b.date));
  const past = rows.filter((r) => r.status !== 'waiting' && r.status !== 'upcoming').sort((a, b) => b.date.localeCompare(a.date));
  return [...ahead, ...past];
}

/** The latest `limit` team challenges + the total (for "See all {total}"). */
export async function myTeamChallenges(teamId: string, limit = 10): Promise<{ rows: TeamChallengeRow[]; total: number }> {
  await wait();
  if (!SAMPLE || teamId !== 'team-strikers') return { rows: [], total: 0 };
  const all = orderChallenges(HISTORY);
  return { rows: all.slice(0, limit), total: all.length };
}

export async function topTeams(sport: string, f: RankFilters, centre?: LatLng): Promise<RankedTeamRow[]> {
  await wait(350);
  if (!SAMPLE) return [];
  return rankTeams(RANKING[sport] ?? [], sport, f, centre, MY_TEAMS[sport]?.id);
}

/** Last ground used against this opponent (else the team's last ground, else Vyttila Hub). */
export function lastGroundFor(opponentId: string): string {
  return HISTORY.find((h) => h.opponent.id === opponentId)?.groundId ?? HISTORY[0]?.groundId ?? 'vyttila';
}
export const groundById = (id: string) => GROUNDS.find((g) => g.id === id) ?? GROUNDS[0]!;

/** Sends a team challenge; it shows at the top of My challenges as "Waiting". */
export async function sendTeamChallenge(input: { opponent: RankedTeamRow; sport: string; date: string; time: string; groundId: string }): Promise<TeamChallengeRow> {
  await wait(200);
  const row: TeamChallengeRow = {
    id: `tc-${Date.now()}`,
    opponent: { id: input.opponent.id, name: input.opponent.name, short: input.opponent.short, initials: input.opponent.initials },
    sport: input.sport,
    status: 'waiting',
    date: input.date,
    time: input.time,
    groundId: input.groundId,
    sentAt: Date.now(),
  };
  HISTORY = [row, ...HISTORY];
  return row;
}
export async function undoTeamChallenge(id: string): Promise<void> {
  HISTORY = HISTORY.filter((h) => h.id !== id);
}
