import type { SkillLevel } from '@/components/ui/SkillLevel';
import { TEAM_CHALLENGE_SPORT_IDS } from '@/config/challengeSports';
import { GROUNDS } from './challenges';
import { advance, complete, matchStart, outcomeOf, type Score, type TeamStatus } from './challengeLifecycle';
import { haversineKm, type LatLng } from './tournaments';

/**
 * Team challenges (owner spec, Dec 2026). DESIGN PHASE: typed mock with fake latency.
 * TODO(api):
 *   GET  /me/teams                               → the player's teams (one per sport)
 *   GET  /teams/:id/challenges?limit=10           → latest team challenges + total
 *   GET  /rankings/teams?sport&withinKm&season&level&lat&lng
 *   POST /teams/:id/challenges { opponentId, date, time, groundId }   · POST /challenges/:id/withdraw
 *
 * Challenge points come only from VERIFIED results: a team challenge counts for
 * points and the Sports Passport after BOTH captains sign off the result.
 */

export type { TeamStatus } from './challengeLifecycle';
export type ChallengeCategory = 'team' | 'player' | 'open' | 'fitness';
/** The player's own id for Player / Open / Fitness challenges. */
export const ME = 'me';
/** `role`: only a captain or admin can enter, confirm or dispute a result. */
export type MyTeamInfo = { id: string; name: string; short: string; initials: string; sport: string; role: 'captain' | 'admin' | 'member' };
export type TeamChallengeRow = {
  id: string;
  opponent: { id: string; name: string; short: string; initials: string };
  sport: string;
  status: TeamStatus;
  date: string; // yyyy-mm-dd (match day)
  time: string; // "07:00"
  groundId: string;
  /** When it was sent (newest first in lists). */
  createdAt: number;
  /** Sent by your team, or received from the opponent (only sent Pending rows have ✕). */
  direction: 'sent' | 'received';
  /** The player's team this challenge belongs to. Compare as strings. */
  fromTeamId: string;
  /** The opponent (team or player; same as `opponent.id`). */
  toTeamId: string;
  /** Team · Player · Open · Fitness. Non-team challenges belong to the player (`fromTeamId` = ME). */
  category: ChallengeCategory;
  /** Free-text place when it isn't a ground ("With Meera K."). */
  place?: string;
  /** Title override ("Your open: U-16 cricket", "Couple: 10K steps a day"). */
  title?: string;
  /** Fitness in progress: "Day 4 of 7". */
  progress?: string;
  withdrawnBy?: 'you' | 'team';
  withdrawnAt?: number;
  /** Result, always from the player's side. */
  score?: Score;
  enteredBy?: 'us' | 'them';
  resultAt?: number;
  outcome?: 'won' | 'lost' | 'draw';
  points?: number;
  /** "Verified by both captains", or confirmed automatically after 24 h. */
  verified?: 'both' | 'auto';
  disputeReason?: string;
  /** Who did not turn up (forfeit). */
  forfeitBy?: 'us' | 'them';
  /** Match rules ("T10 · tennis ball"); defaults per sport (formatOf). */
  format?: string;
  /** A note from the challenger, shown on Challenge details. */
  message?: string;
  /** Fitness: running / walking (sport filter). */
  activity?: 'running' | 'walking' | 'cycling';
  /** Points at stake: +pointsWin / −pointsLoss (see stakesOf). */
  pointsWin?: number;
  pointsLoss?: number;
  /** Withdrew less than 24 h before the match (counts on the team's record). */
  lateWithdrawal?: boolean;
  closedAt?: number;
  /** Player challenge: accepted, waiting for this side to confirm the match. */
  needsConfirm?: 'us' | 'them';
  /** Player challenge, doubles: the partner I bring. */
  partner?: { id: string; name: string };
  /** Match rules in words ("Best of 3 games to 21"). */
  rules?: string;
  /** Open / Fitness rows from their own service: who created it, and the status in its own words. */
  createdByMe?: boolean;
  label?: string;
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
  /** Public team ID shown on the team profile and searchable ("MM-4821"). */
  code: string;
  /** Withdrew more Pending challenges than WITHDRAW_LIMIT allows: shows "Often withdraws". */
  oftenWithdraws?: boolean;
  /** More forfeits (no-shows) than FORFEIT_LIMIT allows: shows "No-show risk". */
  noShowRisk?: boolean;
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
  cricket: { id: 'team-strikers', name: 'Kakkanad Strikers', short: 'Strikers', initials: 'KKS', sport: 'cricket', role: 'captain' },
  football: { id: 'team-vyttila-fc', name: 'Vyttila FC', short: 'Vyttila FC', initials: 'VF', sport: 'football', role: 'member' },
};

const opp = (id: string, name: string, short: string, initials: string) => ({ id, name, short, initials });
const EAGLES = opp('xt-edp-eagles', 'Edappally Eagles', 'Eagles', 'EDE');
const TECHIES = opp('xt-infopark-xi', 'InfoPark Techies XI', 'Techies XI', 'TXI');
const KNIGHTS = opp('xt-kochi-knights', 'Kochi Knights', 'Knights', 'KNI');
const WARRIORS = opp('xt-warriors-cc', 'Warriors CC', 'Warriors', 'WAR');
const TUSKERS = opp('xt-trp-tuskers', 'Thrippunithura Tuskers', 'Tuskers', 'TUS');
const PANTHERS = opp('xt-aluva-panthers', 'Aluva Panthers', 'Panthers', 'PAN');
const FORT_KOCHI = opp('xt-fort-kochi-cc', 'Fort Kochi CC', 'Fort Kochi', 'FKC');
const MARINE = opp('xt-marine-utd', 'Marine Drive United', 'Marine Utd', 'MU');
const ANJALI = opp('p-anjali', 'Anjali N.', 'Anjali', 'AN');
const JITHIN = opp('p-jithin', 'Jithin T.', 'Jithin', 'JT');
const RAHUL = opp('p-rahul', 'Rahul M.', 'Rahul', 'RM');
const MEERA = opp('p-meera', 'Meera K.', 'Meera', 'MK');
const U16 = opp('open-u16', 'U-16 cricket', 'U-16 cricket', 'U16');

const ago = (days: number) => Date.now() - days * DAY;
const HOUR = 3600000;
/** A start time later today (sample "Match day"). */
const laterToday = () => `${String(Math.min(23, new Date().getHours() + 2)).padStart(2, '0')}:00`;
/** Sample "Today 4:00 PM" (later today once 4 PM has passed). */
const todayAt4 = () => (new Date().getHours() < 16 ? '16:00' : laterToday());
type Sample = Omit<TeamChallengeRow, 'fromTeamId' | 'direction' | 'toTeamId' | 'category'> & Partial<Pick<TeamChallengeRow, 'direction' | 'fromTeamId' | 'category'>>;
/** A completed (verified by both captains) sample. */
const played = (r: Sample, us: number, them: number): Sample => {
  const at = matchStart(r) + 5 * HOUR;
  return complete({ ...r, score: { us, them }, enteredBy: 'us', resultAt: at }, 'both', at);
};
/**
 * Kakkanad Strikers' team challenges across the whole lifecycle. Dates are relative to today and
 * `advance()` moves them on when read (accepted today → Match day, past → result to enter, …).
 */
let HISTORY: TeamChallengeRow[] = (
  [
    // Team · Pending
    {
      id: 'tc-r1',
      opponent: EAGLES,
      sport: 'cricket',
      status: 'pending',
      direction: 'received',
      date: iso(2),
      time: '07:00',
      groundId: 'vyttila',
      createdAt: ago(0.5),
      format: 'T20 · leather ball',
      message: 'Good game last time! Rematch at Vyttila? We bring the balls, you bring the umpire.',
    },
    { id: 'tc-1', opponent: WARRIORS, sport: 'cricket', status: 'pending', date: iso(6), time: '18:00', groundId: 'infopark', createdAt: ago(0.2) },
    // Team · Matchday (accepted for today) and Upcoming
    { id: 'tc-md', opponent: KNIGHTS, sport: 'cricket', status: 'accepted', date: iso(0), time: todayAt4(), groundId: 'kaloor', createdAt: ago(2) },
    { id: 'tc-2', opponent: FORT_KOCHI, sport: 'cricket', status: 'accepted', date: iso(10), time: '07:00', groundId: 'vyttila', createdAt: ago(1) },
    // Results that need you: a team score to enter (played yesterday) and a player result to confirm
    { id: 'tc-rp1', opponent: TECHIES, sport: 'cricket', status: 'accepted', date: iso(-1), time: '07:00', groundId: 'kaloor', createdAt: ago(4) },
    {
      id: 'tc-rp2',
      category: 'player',
      fromTeamId: ME,
      opponent: RAHUL,
      sport: 'badminton',
      status: 'result_pending',
      date: iso(-1),
      time: '18:00',
      groundId: 'shuttle',
      createdAt: ago(5),
      score: { us: 1, them: 2 },
      enteredBy: 'them',
      resultAt: Date.now() - 3 * HOUR,
    },
    // Player
    {
      id: 'pl-1',
      category: 'player',
      fromTeamId: ME,
      opponent: ANJALI,
      sport: 'badminton',
      status: 'pending',
      date: iso(1),
      time: '07:00',
      groundId: 'infopark',
      createdAt: ago(0.3),
    },
    {
      id: 'pl-2',
      category: 'player',
      fromTeamId: ME,
      opponent: JITHIN,
      sport: 'badminton',
      status: 'accepted',
      date: iso(4),
      time: '18:00',
      groundId: 'shuttle',
      createdAt: ago(1.5),
    },
    // Open
    {
      id: 'op-1',
      category: 'open',
      fromTeamId: ME,
      opponent: U16,
      title: 'Your open: U-16 cricket',
      sport: 'cricket',
      status: 'pending',
      date: iso(3),
      time: '09:00',
      groundId: 'kaloor',
      createdAt: ago(0.7),
    },
    {
      id: 'op-2',
      category: 'open',
      fromTeamId: ME,
      opponent: MARINE,
      sport: 'football',
      status: 'accepted',
      date: iso(2),
      time: '17:00',
      groundId: 'maidaan',
      format: 'Football 7s',
      createdAt: ago(2.2),
    },
    // Fitness
    {
      id: 'ft-1',
      category: 'fitness',
      fromTeamId: ME,
      direction: 'received',
      opponent: ANJALI,
      title: 'Anjali invited you: 50 km week',
      sport: 'fitness',
      status: 'pending',
      date: iso(4),
      time: '06:00',
      groundId: 'vyttila',
      place: 'Ride · 7 days',
      activity: 'cycling',
      createdAt: ago(0.4),
    },
    {
      id: 'ft-2',
      category: 'fitness',
      fromTeamId: ME,
      opponent: MEERA,
      title: 'Couple: 10K steps a day',
      sport: 'fitness',
      status: 'accepted',
      date: iso(-3),
      time: '06:00',
      groundId: 'vyttila',
      place: 'With Meera K.',
      activity: 'walking',
      progress: 'Day 4 of 7',
      createdAt: ago(4),
    },
    {
      id: 'tc-ac',
      opponent: KNIGHTS,
      sport: 'cricket',
      status: 'awaiting_confirm',
      date: iso(-2),
      time: '07:00',
      groundId: 'kaloor',
      createdAt: ago(6),
      score: { us: 156, them: 149 },
      enteredBy: 'us',
      resultAt: Date.now() - 5 * HOUR,
    },
    {
      id: 'tc-dp',
      opponent: WARRIORS,
      sport: 'cricket',
      status: 'disputed',
      date: iso(-4),
      time: '16:30',
      groundId: 'vyttila',
      createdAt: ago(8),
      score: { us: 120, them: 131 },
      enteredBy: 'them',
      resultAt: ago(3),
      disputeReason: 'We scored 131, not 120: the last two overs were missed.',
    },
    // Completed (verified)
    played(
      {
        id: 'pl-3',
        category: 'player',
        fromTeamId: ME,
        opponent: RAHUL,
        sport: 'badminton',
        status: 'accepted',
        date: iso(-12),
        time: '18:00',
        groundId: 'shuttle',
        createdAt: ago(15),
      },
      1,
      2,
    ),
    played(
      {
        id: 'pl-4',
        category: 'player',
        fromTeamId: ME,
        opponent: ANJALI,
        sport: 'badminton',
        status: 'accepted',
        date: iso(-20),
        time: '07:00',
        groundId: 'shuttle',
        createdAt: ago(23),
      },
      2,
      0,
    ),
    played({ id: 'tc-4', opponent: TECHIES, sport: 'cricket', status: 'accepted', date: iso(-3), time: '07:00', groundId: 'maidaan', createdAt: ago(9) }, 164, 151),
    played({ id: 'tc-5', opponent: EAGLES, sport: 'cricket', status: 'accepted', date: iso(-10), time: '07:00', groundId: 'vyttila', createdAt: ago(15) }, 142, 150),
    played({ id: 'tc-7', opponent: TUSKERS, sport: 'cricket', status: 'accepted', date: iso(-17), time: '16:00', groundId: 'kaloor', createdAt: ago(22) }, 171, 160),
    played({ id: 'tc-8', opponent: KNIGHTS, sport: 'cricket', status: 'accepted', date: iso(-31), time: '07:00', groundId: 'kaloor', createdAt: ago(36) }, 148, 148),
    played({ id: 'tc-10', opponent: EAGLES, sport: 'cricket', status: 'accepted', date: iso(-45), time: '07:00', groundId: 'kaloor', createdAt: ago(50) }, 133, 152),
    played({ id: 'tc-11', opponent: TECHIES, sport: 'cricket', status: 'accepted', date: iso(-52), time: '07:00', groundId: 'maidaan', createdAt: ago(57) }, 158, 141),
    // History only
    {
      id: 'tc-3',
      opponent: TUSKERS,
      sport: 'cricket',
      direction: 'received',
      status: 'withdrawn',
      withdrawnBy: 'team',
      withdrawnAt: ago(1.5),
      date: iso(4),
      time: '07:00',
      groundId: 'palari',
      createdAt: ago(2),
    },
    {
      id: 'tc-6',
      opponent: PANTHERS,
      sport: 'cricket',
      status: 'removed',
      withdrawnBy: 'you',
      withdrawnAt: ago(17),
      date: iso(-14),
      time: '07:00',
      groundId: 'palari',
      createdAt: ago(18),
    },
    { id: 'tc-9', opponent: WARRIORS, sport: 'cricket', status: 'declined', closedAt: ago(41), date: iso(-38), time: '16:30', groundId: 'vyttila', createdAt: ago(42) },
    { id: 'tc-cx', opponent: EAGLES, sport: 'cricket', status: 'cancelled', closedAt: ago(24), date: iso(-20), time: '07:00', groundId: 'vyttila', createdAt: ago(27) },
    // Sent 3 days ago, never answered: expires on read (48 h).
    { id: 'tc-ex', opponent: TECHIES, sport: 'cricket', status: 'pending', date: iso(5), time: '19:00', groundId: 'infopark', createdAt: ago(3) },
    {
      id: 'tc-ff',
      opponent: KNIGHTS,
      sport: 'cricket',
      status: 'forfeit',
      forfeitBy: 'them',
      closedAt: ago(59),
      date: iso(-59),
      time: '16:00',
      groundId: 'kaloor',
      createdAt: ago(64),
    },
    {
      id: 'tc-13',
      opponent: PANTHERS,
      sport: 'cricket',
      status: 'removed',
      withdrawnBy: 'you',
      withdrawnAt: ago(70),
      date: iso(-66),
      time: '07:00',
      groundId: 'palari',
      createdAt: ago(71),
    },
  ] satisfies Sample[]
).map((r) => ({ direction: 'sent' as const, category: 'team' as const, fromTeamId: 'team-strikers', ...r, toTeamId: r.opponent.id }));

/** Applies the time-based lifecycle changes (TODO(api): the server's scheduler does this). */
function tick(now = Date.now()) {
  HISTORY = HISTORY.map((r) => advance(r.pointsWin === undefined ? withStakes(r) : r, now));
}

/** Sports with a final score between two sides (fitness has none). */
const RESULT_SPORTS = new Set(['football', 'cricket', 'badminton', 'volleyball', 'pickleball']);
/** Results of the player's challenges for the shared results record (see services/squads): verified, waiting or disputed. */
export function challengeResultsFeed() {
  if (!SAMPLE) return [];
  tick();
  const team = new Map(Object.values(MY_TEAMS).map((x) => [String(x.id), x.name]));
  return HISTORY.filter((r) => r.score && RESULT_SPORTS.has(r.sport) && ['completed', 'awaiting_confirm', 'result_pending', 'disputed'].includes(r.status)).map((r) => ({
    externalId: r.id,
    sport: r.sport,
    playedAt: new Date(matchStart(r)).toISOString(),
    opponent: r.opponent.name,
    outcome: r.outcome ?? outcomeOf(r.score!, r.sport),
    score: `${r.score!.us}–${r.score!.them}`,
    status: r.status === 'completed' ? ('verified' as const) : r.status === 'disputed' ? ('disputed' as const) : ('pending' as const),
    source: 'challenge' as const,
    venue: groundById(r.groundId).name,
    us: team.get(String(r.fromTeamId)),
  }));
}

/**
 * Open and Fitness challenges live in their own services. Each registers itself here, so My challenges,
 * History and Profile read every type from this one place. A source's row replaces a sample with the same id.
 */
const SOURCES: (() => Promise<TeamChallengeRow[]>)[] = [];
export const registerChallengeSource = (fn: () => Promise<TeamChallengeRow[]>) => {
  SOURCES.push(fn);
};
async function withSources(rows: TeamChallengeRow[]): Promise<TeamChallengeRow[]> {
  const extra = (await Promise.all(SOURCES.map((fn) => fn().catch(() => [])))).flat();
  const ids = new Set(extra.map((r) => r.id));
  return [...extra, ...rows.filter((r) => !ids.has(r.id))];
}

/** One challenge (Challenge details). TODO(api): GET /challenges/:id. */
export async function challengeById(id: string): Promise<TeamChallengeRow | undefined> {
  await wait(120);
  tick();
  return (await withSources(HISTORY)).find((h) => h.id === id);
}

/** Fill the stakes; a row already scored without them (samples) gets points that match. */
function withStakes(r: TeamChallengeRow): TeamChallengeRow {
  const s = stakesOf(r);
  const points = r.status !== 'completed' ? r.points : r.outcome === 'won' ? s.pointsWin : r.outcome === 'lost' ? -s.pointsLoss : r.points;
  return { ...r, ...s, points };
}

/** Default match rules per sport. */
const FORMATS: Record<string, string> = {
  cricket: 'T10 · tennis ball',
  football: '7-a-side · 2 × 25 min',
  volleyball: 'Best of 5 sets',
  badminton: 'Singles · best of 3 games',
  pickleball: 'Doubles · games to 11',
  cycling: '40 km club ride',
};
export const formatOf = (r: Pick<TeamChallengeRow, 'format' | 'sport' | 'title'>) => r.format ?? FORMATS[r.sport] ?? r.title ?? 'Friendly';

/** A team's season rank and points in a sport (undefined for players / unknown teams). */
export function standingOf(sport: string, teamId: string): { rank: number; points: number } | undefined {
  const r = rankTeams(RANKING[sport] ?? [], sport, { ...DEFAULT_FILTERS, withinKm: null }, undefined, undefined).find((t) => t.id === teamId);
  return r ? { rank: r.rank, points: r.points } : undefined;
}
/**
 * Points at stake. Team: beating a higher-ranked team is worth more (+40 / −15), a lower-ranked
 * one less (+25 / −20). Player / Open / Fitness: +30 / −10. TODO(api): the server sets these.
 */
export function stakesOf(r: Pick<TeamChallengeRow, 'category' | 'sport' | 'fromTeamId' | 'opponent' | 'pointsWin' | 'pointsLoss'>): { pointsWin: number; pointsLoss: number } {
  if (r.pointsWin !== undefined && r.pointsLoss !== undefined) return { pointsWin: r.pointsWin, pointsLoss: r.pointsLoss };
  if (r.category !== 'team') return { pointsWin: 30, pointsLoss: 10 };
  const them = standingOf(r.sport, r.opponent.id);
  const us = standingOf(r.sport, r.fromTeamId);
  return them && us && them.points > us.points ? { pointsWin: 40, pointsLoss: 15 } : { pointsWin: 25, pointsLoss: 20 };
}
/** Head to head against this opponent: verified wins – losses. */
export function headToHead(opponentId: string): { won: number; lost: number } {
  const done = HISTORY.filter((h) => h.opponent.id === opponentId && h.status === 'completed');
  return { won: done.filter((h) => h.outcome === 'won').length, lost: done.filter((h) => h.outcome === 'lost').length };
}

type Seed = Omit<RankedTeamRow, 'rank' | 'distanceKm' | 'mine' | 'sport' | 'code'> & { lat: number; lng: number; allPoints: number };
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
    t('xt-edp-eagles', 'Edappally Eagles', 'Eagles', 'EDE', 'advanced', 1842, 3880, 18, 3, 10.0261, 76.3083),
    t('xt-infopark-xi', 'InfoPark Techies XI', 'Techies XI', 'TXI', 'advanced', 1790, 3120, 16, 4, 10.0105, 76.364),
    t('xt-kochi-knights', 'Kochi Knights', 'Knights', 'KNI', 'intermediate', 1744, 3410, 15, 5, 9.9972, 76.2997),
    t('team-strikers', 'Kakkanad Strikers', 'Strikers', 'KKS', 'intermediate', 1688, 2790, 12, 6, 10.0159, 76.3419),
    t('xt-warriors-cc', 'Warriors CC', 'Warriors', 'WAR', 'advanced', 1701, 3550, 13, 6, 9.9673, 76.3184),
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
    t('xt-kaloor-volley', 'Kaloor Volley Club', 'Kaloor VC', 'KV', 'advanced', 960, 2640, 9, 5, 9.9972, 76.2997),
    t('xt-vyt-blockers', 'Vyttila Blockers', 'Blockers', 'VB', 'beginner', 880, 1490, 8, 7, 9.9673, 76.3184),
    t('xt-edp-setters', 'Edappally Setters', 'Setters', 'ES', 'intermediate', 820, 1720, 7, 7, 10.0261, 76.3083),
  ],
  // Badminton / Pickleball: a "team" is a doubles pair or a club.
  badminton: [
    t('xt-smash-bros', 'Smash Brothers', 'Smash Bros', 'SB', 'advanced', 1160, 3240, 15, 3, 10.023, 76.33),
    t('xt-kdv-doubles', 'Kadavanthra Doubles', 'Kadavanthra', 'KD', 'advanced', 1090, 2980, 13, 4, 9.9667, 76.2995),
    t('xt-shuttle-club', 'Shuttle Hub Club', 'Shuttle Hub', 'SH', 'intermediate', 1010, 2400, 12, 5, 10.023, 76.33),
    t('xt-edp-feathers', 'Edappally Feathers', 'Feathers', 'EF', 'intermediate', 940, 2100, 10, 6, 10.0273, 76.3087),
    t('xt-palari-pair', 'Anu & Riya (Palarivattom)', 'Anu & Riya', 'AR', 'beginner', 860, 1500, 9, 7, 10.001, 76.306),
  ],
  pickleball: [
    t('xt-dink-masters', 'Dink Masters', 'Dink Masters', 'DM', 'advanced', 1120, 2310, 14, 3, 10.0273, 76.3087),
    t('xt-kitchen-club', 'Kochi Kitchen Club', 'Kitchen Club', 'KC', 'intermediate', 1050, 2050, 12, 4, 9.9822, 76.2756),
    t('xt-paddle-pals', 'Paddle Pals Kakkanad', 'Paddle Pals', 'PP', 'intermediate', 980, 1840, 11, 5, 10.0159, 76.3419),
    t('xt-third-shot', 'Third Shot Drop', 'Third Shot', 'TS', 'beginner', 900, 1460, 9, 6, 10.023, 76.33),
    t('xt-net-ninjas', 'Net Ninjas Vyttila', 'Net Ninjas', 'NN', 'beginner', 840, 1210, 8, 7, 9.9673, 76.3184),
  ],
  // Cycling: a "team" is a cycling club.
  cycling: [
    t('xt-pedal-kochi', 'Pedal Kochi', 'Pedal Kochi', 'PK', 'advanced', 1180, 3560, 16, 3, 9.9822, 76.2756),
    t('xt-hill-riders', 'Hill Riders Club', 'Hill Riders', 'HR', 'advanced', 1100, 3010, 14, 4, 10.0159, 76.3419),
    t('xt-cochin-cyclists', 'Cochin Cyclists', 'Cochin Cyclists', 'CC', 'intermediate', 1020, 2770, 12, 5, 9.9658, 76.2421),
    t('xt-infopark-wheels', 'InfoPark Wheels', 'IP Wheels', 'IW', 'intermediate', 950, 1980, 10, 6, 10.0105, 76.364),
    t('xt-vembanad-spin', 'Vembanad Spin Club', 'Vembanad Spin', 'VS', 'beginner', 870, 1620, 8, 7, 9.9439, 76.3482),
  ],
};
/** Phase-one sports only (see config/challengeSports). */
export const RANKED_SPORTS = TEAM_CHALLENGE_SPORT_IDS.filter((id) => RANKING[id]);

/** Stable public team ID ("MM-" + 4 digits). TODO(api): assigned by the server when a team is created. */
export function teamCode(id: string) {
  let h = 17;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9000;
  return `MM-${1000 + h}`;
}
export type TeamHit = { id: string; name: string; short: string; initials: string; sport: string; code: string; points: number; mine: boolean };
/** Teams by name or team ID ("eagles", "MM-4821", "4821"). Phase-one sports only. */
export async function searchTeams(q: string): Promise<TeamHit[]> {
  await wait(120);
  const t = q.trim().toLowerCase();
  if (!SAMPLE || t.length < 2) return [];
  const digits = t.replace(/^mm-?/, '');
  return RANKED_SPORTS.flatMap((sport) =>
    (RANKING[sport] ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      short: s.short,
      initials: s.initials,
      sport,
      code: teamCode(s.id),
      points: s.points,
      mine: s.id === MY_TEAMS[sport]?.id,
    })),
  ).filter((h) => h.name.toLowerCase().includes(t) || h.short.toLowerCase().includes(t) || (/^\d{2,4}$/.test(digits) && h.code.slice(3).startsWith(digits)));
}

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
      code: teamCode(s.id),
    }));
}

/** The player's team in a sport (undefined when they have none). */
/** Every team the player is in (Profile → Badge: captains and admins can set the team badge). */
export async function myTeams(): Promise<MyTeamInfo[]> {
  await wait(80);
  return SAMPLE ? Object.values(MY_TEAMS) : [];
}
export async function myTeamFor(sport: string): Promise<MyTeamInfo | undefined> {
  await wait(80);
  return SAMPLE ? MY_TEAMS[sport] : undefined;
}

/** Newest first (by when it was sent). */
export function orderChallenges(rows: TeamChallengeRow[]): TeamChallengeRow[] {
  return [...rows].sort((a, b) => b.createdAt - a.createdAt);
}

/** One team's latest `limit` challenges (all when omitted) + the total. */
export async function myTeamChallenges(teamId: string, limit?: number): Promise<{ rows: TeamChallengeRow[]; total: number }> {
  await wait();
  if (!SAMPLE) return { rows: [], total: 0 };
  tick();
  const all = orderChallenges(HISTORY.filter((r) => String(r.fromTeamId) === String(teamId)));
  return { rows: limit ? all.slice(0, limit) : all, total: all.length };
}

/** Every team challenge of all the player's teams (Profile → Challenge history), newest first. */
export async function allMyTeamChallenges(): Promise<TeamChallengeRow[]> {
  await wait();
  tick();
  const mine = new Set([ME, ...Object.values(MY_TEAMS).map((t) => String(t.id))]);
  // Samples are development only; challenges the player made in this session always show.
  const own = HISTORY.filter((r) => mine.has(String(r.fromTeamId)) && (SAMPLE || r.id.startsWith('pc-')));
  return orderChallenges(await withSources(own));
}

export async function topTeams(sport: string, f: RankFilters, centre?: LatLng): Promise<RankedTeamRow[]> {
  await wait(350);
  if (!SAMPLE) return [];
  return rankTeams(RANKING[sport] ?? [], sport, f, centre, MY_TEAMS[sport]?.id).map((r) => ({ ...r, ...integrityFlags(r.id) }));
}

/** One team with its place in its sport (no distance or level filter), or undefined. */
export async function rankedTeam(teamId: string, centre?: LatLng): Promise<RankedTeamRow | undefined> {
  if (!SAMPLE) return undefined;
  const sport = RANKED_SPORTS.find((x) => RANKING[x]!.some((t) => t.id === teamId));
  return sport ? (await topTeams(sport, { ...DEFAULT_FILTERS, withinKm: null }, centre)).find((t) => t.id === teamId) : undefined;
}
/** The ranked team behind a squad: same name, same sport. TODO(api): squads and ranked teams share one id. */
export const teamIdFor = (name: string, sport: string) => (SAMPLE && RANKED_SPORTS.includes(sport) ? RANKING[sport]?.find((t) => t.name === name)?.id : undefined);

/** Team challenge venue names (sample, owner spec) where they differ from the shared venue list. */
const TEAM_GROUND_NAMES: Record<string, string> = { kaloor: 'Kaloor Stadium Nets', infopark: 'Infopark Turf', edappally: 'Edappally Box Arena' };
export const groundById = (id: string) => {
  const g = GROUNDS.find((x) => x.id === id) ?? GROUNDS[0]!;
  return { ...g, name: TEAM_GROUND_NAMES[g.id] ?? g.name };
};

/** Sends a team challenge: saved straight away as Pending (also listed under Profile → My challenges).
 *  TODO(api): the server notifies the opponent's captain (Accept / Decline). */
export async function sendTeamChallenge(input: {
  fromTeamId: string;
  opponent: RankedTeamRow;
  sport: string;
  date: string;
  time: string;
  groundId: string;
}): Promise<TeamChallengeRow> {
  await wait(250);
  const row: TeamChallengeRow = {
    id: `tc-${Date.now()}`,
    opponent: { id: input.opponent.id, name: input.opponent.name, short: input.opponent.short, initials: input.opponent.initials },
    sport: input.sport,
    status: 'pending',
    direction: 'sent',
    fromTeamId: String(input.fromTeamId),
    toTeamId: input.opponent.id,
    category: 'team',
    date: input.date,
    time: input.time,
    groundId: input.groundId,
    createdAt: Date.now(),
  };
  HISTORY = [row, ...HISTORY];
  return row;
}

/**
 * ✕ shows only on Pending challenges your team SENT (owner spec, Dec 2026). Received ones are
 * answered with Accept / Decline. Status compared lower-case.
 */
export const canRemove = (row: Pick<TeamChallengeRow, 'status' | 'direction'>) => String(row.status).toLowerCase() === 'pending' && row.direction === 'sent';

export type RemoveResult = { ok: true; row: TeamChallengeRow; notice: string } | { ok: false; reason: TeamStatus; row: TeamChallengeRow };
const DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const hhmm = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h! + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h! < 12 ? 'AM' : 'PM'}`;
};
/** The opponent's notification: "Kakkanad Strikers withdrew their challenge for Sat 12 Dec · 7:00 AM". */
export function withdrawNotice(teamName: string, row: Pick<TeamChallengeRow, 'date' | 'time'>) {
  const [y, m, d] = row.date.split('-').map(Number);
  const day = new Date(y!, m! - 1, d!);
  return `${teamName} withdrew their challenge for ${DOW3[day.getDay()]} ${d} ${MON3[m! - 1]} · ${hhmm(row.time)}`;
}

/**
 * Remove a Pending challenge you sent. The record is kept as Removed (history), the
 * held ground booking is released and the opponent is told. If the opponent accepted (or it
 * was withdrawn) first, the server's first action wins and this returns ok: false.
 * TODO(api): POST /challenges/:id/withdraw → 409 { status } when already accepted / withdrawn;
 *            the server releases the ground hold and sends the opponent `notice`.
 */
export async function removeTeamChallenge(id: string, fallbackTeam?: MyTeamInfo): Promise<RemoveResult | undefined> {
  await wait(200);
  tick();
  const row = HISTORY.find((h) => h.id === id);
  if (!row) return undefined;
  // The withdrawing team is the challenge's own team (the sender), whatever page it was removed from.
  const team = Object.values(MY_TEAMS).find((t) => String(t.id) === String(row.fromTeamId)) ?? fallbackTeam ?? { id: String(row.fromTeamId), name: 'Your team' };
  if (row.status !== 'pending') return { ok: false, reason: row.status, row };
  const next: TeamChallengeRow = { ...row, status: 'removed', withdrawnBy: 'you', withdrawnAt: Date.now() };
  HISTORY = HISTORY.map((h) => (h.id === id ? next : h));
  logWithdrawal(team.id, next.withdrawnAt!);
  return { ok: true, row: next, notice: withdrawNotice(team.name, row) };
}

// ── Player challenges (services/playerChallenges.ts holds the rules) ──────
/** Player challenges in the store, up to date. */
export function playerRows(): TeamChallengeRow[] {
  tick();
  return HISTORY.filter((r) => r.category === 'player');
}
export function addPlayerRow(row: TeamChallengeRow) {
  HISTORY = [withStakes(row), ...HISTORY];
}
/** Changes a player challenge when `ok` still holds (it may have expired or been answered meanwhile). */
export const updatePlayerRow = (id: string, ok: (r: TeamChallengeRow) => boolean, change: (r: TeamChallengeRow) => TeamChallengeRow) =>
  update(id, (r) => r.category === 'player' && ok(r), change);

// ── Results: enter · confirm · dispute ───────────────────────────────────
/** The player's own team by id (sample). */
export const myTeamById = (id: string): MyTeamInfo | undefined => (SAMPLE ? Object.values(MY_TEAMS).find((t) => String(t.id) === String(id)) : undefined);
/** The player's role in the team a challenge belongs to. */
export const roleFor = (fromTeamId: string) => Object.values(MY_TEAMS).find((t) => String(t.id) === String(fromTeamId))?.role ?? 'member';
/** Team: only a captain or admin can answer, enter, confirm or dispute. Player / Open / Fitness: the player. */
export const canManageResult = (row: Pick<TeamChallengeRow, 'fromTeamId' | 'category'>) => row.category !== 'team' || roleFor(row.fromTeamId) !== 'member';
/** A result waits on the player: one to enter, or the other side's to confirm. */
export const needsAction = (row: Pick<TeamChallengeRow, 'status' | 'fromTeamId' | 'category'>) => row.status === 'result_pending' && canManageResult(row);

export type ResultAction = { ok: true; row: TeamChallengeRow } | { ok: false; reason: 'not-allowed' | 'changed'; row?: TeamChallengeRow };
async function update(id: string, ok: (r: TeamChallengeRow) => boolean, change: (r: TeamChallengeRow) => TeamChallengeRow): Promise<ResultAction> {
  await wait(220);
  tick();
  const row = HISTORY.find((h) => h.id === id);
  if (!row) return { ok: false, reason: 'changed' };
  if (!canManageResult(row)) return { ok: false, reason: 'not-allowed', row };
  if (!ok(row)) return { ok: false, reason: 'changed', row };
  const next = change(row);
  HISTORY = HISTORY.map((h) => (h.id === id ? next : h));
  return { ok: true, row: next };
}
/** Our captain enters the score → Awaiting confirm; their captain is notified (TODO(api): POST /challenges/:id/result). */
/** Accept a received Pending challenge → Accepted (Upcoming). TODO(api): POST /challenges/:id/accept. */
export const acceptTeamChallenge = (id: string) =>
  update(
    id,
    (r) => r.status === 'pending' && r.direction === 'received',
    // Player challenges: the sender still confirms that the match is on.
    (r) => ({ ...r, status: 'accepted', ...(r.category === 'player' ? { needsConfirm: 'them' as const } : null) }),
  );
/** Decline a received Pending challenge → Declined (history only); their captain is told. */
export const declineTeamChallenge = (id: string) =>
  update(
    id,
    (r) => r.status === 'pending' && r.direction === 'received',
    (r) => ({ ...r, status: 'declined', closedAt: Date.now() }),
  );
export const enterResult = (id: string, score: Score) =>
  update(
    id,
    (r) => r.status === 'result_pending' && r.enteredBy !== 'them',
    (r) => ({ ...r, status: 'awaiting_confirm', score: { us: Math.max(0, score.us), them: Math.max(0, score.them) }, enteredBy: 'us', resultAt: Date.now() }),
  );
/** Confirm the other captain's result → Completed, verified by both; points count. */
export const confirmResult = (id: string) =>
  update(
    id,
    (r) => r.status === 'result_pending' && r.enteredBy === 'them' && !!r.score,
    (r) => complete({ ...r, ...stakesOf(r) }, 'both'),
  );
/** Less than this before the start, a withdrawal counts as late on the team's record. */
export const LATE_WITHDRAW_HOURS = 24;
export const isLateWithdrawal = (r: Pick<TeamChallengeRow, 'date' | 'time'>, now = Date.now()) => matchStart(r) - now < LATE_WITHDRAW_HOURS * HOUR;
/**
 * Withdraw from an accepted match (Upcoming / Matchday) → Withdrawn. The ground booking is released
 * and the opponent is told. Less than 24 h before: a late withdrawal on the team's record.
 * TODO(api): POST /challenges/:id/withdraw.
 */
export async function withdrawFromMatch(id: string): Promise<ResultAction> {
  const res = await update(
    id,
    (r) => r.status === 'accepted' || r.status === 'match_day',
    (r) => ({ ...r, status: 'withdrawn', withdrawnBy: 'you', withdrawnAt: Date.now(), lateWithdrawal: isLateWithdrawal(r) }),
  );
  if (res.ok && res.row.lateWithdrawal) logWithdrawal(res.row.fromTeamId, Date.now());
  return res;
}
export const DISPUTE_REASON_MAX = 200;
/** Dispute the other captain's result → Under review; the admin and their captain are notified. */
export const disputeResult = (id: string, reason = '') =>
  update(
    id,
    (r) => r.status === 'result_pending' && r.enteredBy === 'them',
    (r) => ({ ...r, status: 'disputed', disputeReason: reason.trim().slice(0, DISPUTE_REASON_MAX) || undefined }),
  );

// ── Integrity: withdrawals, no-shows, disputes lost ──────────────────────
type Limit = { count: number; days: number };
/** More than `count` withdrawn Pending challenges in `days` days → "Often withdraws". Change here. */
export const WITHDRAW_LIMIT: Limit = { count: 5, days: 30 };
/** More than `count` forfeits (no-shows) in a season → "No-show risk". Change here. */
export const FORFEIT_LIMIT: Limit = { count: 1, days: 180 };
/** teamId → event times. TODO(api): the server counts these. */
type Log = Record<string, number[]>;
const WITHDRAWALS: Log = SAMPLE ? { 'xt-warriors-cc': [1, 3, 6, 9, 14, 21].map(ago) } : {};
const FORFEITS: Log = SAMPLE ? { 'xt-kochi-knights': [59, 120].map(ago) } : {};
const DISPUTES_LOST: Log = SAMPLE ? { 'xt-warriors-cc': [40].map(ago) } : {};
function logWithdrawal(teamId: string, at: number) {
  WITHDRAWALS[teamId] = [...(WITHDRAWALS[teamId] ?? []), at];
}
const within = (times: number[] = [], now: number, days: number) => times.filter((t) => now - t <= days * DAY).length;
export function oftenWithdraws(times: number[] = [], now = Date.now(), limit = WITHDRAW_LIMIT) {
  return within(times, now, limit.days) > limit.count;
}
export function noShowRisk(times: number[] = [], now = Date.now(), limit = FORFEIT_LIMIT) {
  return within(times, now, limit.days) > limit.count;
}
export const teamOftenWithdraws = (teamId: string) => oftenWithdraws(WITHDRAWALS[teamId]);
/** Per-team counters (season) and the two warning flags shown in rankings. */
export function teamIntegrity(teamId: string, now = Date.now()) {
  return {
    withdrawals: within(WITHDRAWALS[teamId], now, WITHDRAW_LIMIT.days),
    forfeits: within(FORFEITS[teamId], now, FORFEIT_LIMIT.days),
    disputesLost: within(DISPUTES_LOST[teamId], now, FORFEIT_LIMIT.days),
    ...integrityFlags(teamId, now),
  };
}
function integrityFlags(teamId: string, now = Date.now()) {
  return { oftenWithdraws: oftenWithdraws(WITHDRAWALS[teamId], now), noShowRisk: noShowRisk(FORFEITS[teamId], now) };
}

// ── When: both teams' usual availability ───────────────────────────────────
/** A weekly slot a team usually plays: day of week (0 = Sun) + "HH:MM". */
export type Usual = { dow: number; time: string };
const USUAL: Record<string, Usual[]> = {
  'team-strikers': [
    { dow: 6, time: '07:00' },
    { dow: 0, time: '07:00' },
    { dow: 3, time: '19:00' },
    { dow: 0, time: '16:00' },
  ],
  'xt-edp-eagles': [
    { dow: 6, time: '07:00' },
    { dow: 5, time: '19:00' },
  ],
  'xt-infopark-xi': [
    { dow: 6, time: '07:00' },
    { dow: 3, time: '19:00' },
  ],
  'xt-kochi-knights': [
    { dow: 0, time: '16:00' },
    { dow: 6, time: '07:00' },
  ],
};
const WEEKEND_MORNINGS: Usual[] = [
  { dow: 6, time: '07:00' },
  { dow: 0, time: '07:00' },
];
export const usualFor = (teamId?: string): Usual[] => (teamId && USUAL[teamId]) || WEEKEND_MORNINGS;

export type WhenSlot = { date: string; time: string; best: boolean };
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/**
 * BEST = the soonest slot (from now, next 14 days) both teams usually play. Then 1–2
 * alternatives, one per weekly pattern: the opponent's usual times first (soonest
 * first), topped up with ours. Slots already past today are skipped.
 */
export function suggestTeamSlots(mine: Usual[], theirs: Usual[], now = new Date()): WhenSlot[] {
  const days = Array.from({ length: 14 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
  const at = (list: Usual[]) =>
    days
      .flatMap((d) =>
        list
          .filter((u) => u.dow === d.getDay())
          .filter((u) => {
            const [h, m] = u.time.split(':').map(Number);
            return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime() > now.getTime();
          })
          .map((u) => ({ date: ymd(d), time: u.time, key: `${u.dow}@${u.time}` })),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const theirKeys = new Set(theirs.map((u) => `${u.dow}@${u.time}`));
  const best = at(mine.filter((u) => theirKeys.has(`${u.dow}@${u.time}`)))[0];
  const out: WhenSlot[] = best ? [{ date: best.date, time: best.time, best: true }] : [];
  const used = new Set(best ? [best.key] : []);
  for (const s of [...at(theirs), ...at(mine)]) {
    if (out.length === 3 || (out.length >= 2 && !theirKeys.has(s.key))) break;
    if (used.has(s.key)) continue;
    used.add(s.key);
    out.push({ date: s.date, time: s.time, best: false });
  }
  return out;
}

// ── Ground: free grounds / turfs at the chosen time ───────────────────────
/** Cycling uses a club ride's start point instead of a ground. */
export type GroundOption = { id: string; name: string; kind: 'Ground' | 'Turf' | 'Court' | 'Start point'; area: string; distanceKm?: number; rating: number; free: boolean };
const GROUND_META: Record<string, { kind: GroundOption['kind']; rating: number; sports: string[] }> = {
  maidaan: { kind: 'Turf', rating: 4.7, sports: ['football'] },
  infopark: { kind: 'Turf', rating: 4.5, sports: ['cricket', 'football', 'cycling'] },
  edappally: { kind: 'Turf', rating: 4.5, sports: ['cricket', 'football', 'pickleball'] },
  vyttila: { kind: 'Ground', rating: 4.4, sports: ['cricket', 'football', 'cycling'] },
  kaloor: { kind: 'Ground', rating: 4.2, sports: ['cricket', 'football', 'volleyball', 'cycling'] },
  palari: { kind: 'Ground', rating: 4.0, sports: ['football', 'volleyball', 'badminton', 'pickleball'] },
  kabaddi: { kind: 'Court', rating: 3.9, sports: ['volleyball'] },
  shuttle: { kind: 'Court', rating: 4.6, sports: ['badminton', 'pickleball'] },
};
/** Sample bookings: a stable pseudo-random ~1 in 3 slots is taken. TODO(api): GET /grounds/availability?date&time&sport. */
function isBooked(groundId: string, date: string, time: string) {
  let h = 7;
  for (const c of `${groundId}|${date}|${time}`) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h % 3 === 0;
}
/** Grounds for the sport, nearest first (ties: better rated), with availability at date + time. */
export function groundsAt(sport: string, date: string, time: string, centre?: LatLng): GroundOption[] {
  return GROUNDS.filter((g) => GROUND_META[g.id]?.sports.includes(sport) ?? false)
    .map((g) => {
      const m = GROUND_META[g.id]!;
      return {
        id: g.id,
        name: TEAM_GROUND_NAMES[g.id] ?? g.name,
        kind: sport === 'cycling' ? ('Start point' as const) : m.kind,
        area: g.area,
        rating: m.rating,
        distanceKm: centre ? haversineKm(centre, g) : undefined,
        free: !isBooked(g.id, date, time),
      };
    })
    .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || b.rating - a.rating);
}
/** Auto pick: the nearest free one (the list is already nearest / best-rated first). */
export const autoGround = (options: GroundOption[]) => options.find((o) => o.free);
