import type { SkillLevel } from '@/components/ui/SkillLevel';
import { TEAM_CHALLENGE_SPORT_IDS } from '@/config/challengeSports';
import { GROUNDS, type Ground } from './challenges';
import { advance, complete, matchStart, outcomeOf, type Score, type TeamStatus } from './challengeLifecycle';
import { tournamentApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import { haversineKm, type LatLng } from './tournaments';

/**
 * Team challenges (owner spec, Dec 2026). Teams, rankings, grounds and challenges come from the tournament server,
 * which also runs the lifecycle for its challenges (ids `chl_…`). The rules below mirror it for rows held here.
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
  /** `code`: the public team ID (MM-####), teams only. */
  opponent: { id: string; name: string; short: string; initials: string; code?: string };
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
const HOUR = 3600000;
/** The server's challenges as last read, and any made here that it doesn't have. */
let HISTORY: TeamChallengeRow[] = [];
const onServer = (id: string) => id.startsWith('chl_');
type ServerRow = TeamChallengeRow & { venue?: { name: string; area: string; lat: number | null; lng: number | null } };

/** Cards and details look the place up by ground id. */
function keepGround(id: string, v: { name: string; area: string; lat?: number | null; lng?: number | null }) {
  if (id && !GROUNDS.some((g) => g.id === id)) GROUNDS.push({ id, name: v.name, area: v.area, lat: v.lat ?? 0, lng: v.lng ?? 0 });
}
let grounds: Promise<void> | null = null;
/** Every ground, once, so a challenge's ground id can be shown as a place. */
export function rememberGrounds(): Promise<void> {
  return (grounds ??= tournamentApi
    .get<{ id: string; name: string; area: string; lat: number | null; lng: number | null }[]>('/grounds')
    .then((list) => list.forEach((g) => keepGround(g.id, g)))
    .catch(() => {
      grounds = null;
    }));
}
function fromServer({ venue, ...r }: ServerRow): TeamChallengeRow {
  if (venue && r.groundId) keepGround(r.groundId, venue);
  return r;
}
/** Puts one server row in place of what was held for it. */
function hold(row: TeamChallengeRow) {
  HISTORY = HISTORY.some((h) => h.id === row.id) ? HISTORY.map((h) => (h.id === row.id ? row : h)) : [row, ...HISTORY];
}
async function load(): Promise<void> {
  try {
    const d = await tournamentApi.get<{ months: { data: ServerRow[] }[] }>('/me/challenges/history', { query: { limit: 200 } });
    HISTORY = [...d.months.flatMap((m) => m.data).map(fromServer), ...HISTORY.filter((h) => !onServer(h.id))];
  } catch {
    // Offline or signed out: keep what was read.
  }
}

/** Applies the time-based lifecycle changes (TODO(api): the server's scheduler does this). */
function tick(now = Date.now()) {
  HISTORY = HISTORY.map((r) => (onServer(r.id) ? r : advance(r.pointsWin === undefined ? withStakes(r) : r, now)));
}

/** Sports with a final score between two sides (fitness has none). */
const RESULT_SPORTS = new Set(['football', 'cricket', 'badminton', 'volleyball', 'pickleball']);
/** Results of the player's challenges for the shared results record (see services/squads): verified, waiting or disputed. */
export function challengeResultsFeed() {
  tick();
  return HISTORY.filter((r) => r.score && RESULT_SPORTS.has(r.sport) && ['completed', 'awaiting_confirm', 'result_pending', 'disputed'].includes(r.status)).map((r) => ({
    externalId: r.id,
    sport: r.sport,
    playedAt: new Date(matchStart(r)).toISOString(),
    opponent: r.opponent.name,
    outcome: r.outcome ?? outcomeOf(r.score!, r.sport),
    score: `${r.score!.us}–${r.score!.them}`,
    status: r.status === 'completed' ? ('verified' as const) : r.status === 'disputed' ? ('disputed' as const) : ('pending' as const),
    source: 'challenge' as const,
    venue: groundById(r.groundId)?.name,
    us: myTeamById(r.fromTeamId)?.name,
  }));
}

/**
 * Open and Fitness challenges live in their own services. Each registers itself here, so My challenges,
 * History and Profile read every type from this one place.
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

/** One challenge (Challenge details). */
export async function challengeById(id: string): Promise<TeamChallengeRow | undefined> {
  await load();
  tick();
  const found = (await withSources(HISTORY)).find((h) => h.id === id);
  if (found || !onServer(id)) return found;
  // An open one the player isn't in has no row.
  const d = await tournamentApi.get<{ row: ServerRow | null }>(`/challenges/${id}`).catch(() => ({ row: null }));
  return d.row ? fromServer(d.row) : undefined;
}

/** Fill the stakes; a row already scored without them gets points that match. */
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
  const t = RANKED.get(teamId);
  return t && t.sport === sport ? { rank: t.rank, points: t.points } : undefined;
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

/** A team as the rankings receive it: season points, all-time points, record, home ground. */
export type Seed = Omit<RankedTeamRow, 'rank' | 'distanceKm' | 'mine' | 'sport'> & { lat: number; lng: number; allPoints: number };
/** Phase-one sports only (see config/challengeSports). */
export const RANKED_SPORTS = TEAM_CHALLENGE_SPORT_IDS;

export type TeamHit = { id: string; name: string; short: string; initials: string; sport: string; code: string; points: number; mine: boolean };
/** Teams by name or team ID ("eagles", "MM-4821", "4821"). Phase-one sports only. */
export async function searchTeams(q: string): Promise<TeamHit[]> {
  if (q.trim().length < 2) return [];
  const found = await tournamentApi.get<TeamHit[]>('/teams/search', { query: { q: q.trim() } });
  return found.filter((t) => (RANKED_SPORTS as readonly string[]).includes(t.sport));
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
      code: s.code,
    }));
}

let MY_TEAMS: MyTeamInfo[] = [];
/** Every team the player is in (Profile → Badge: captains and admins can set the team badge). */
export async function myTeams(): Promise<MyTeamInfo[]> {
  try {
    const list = await tournamentApi.get<MyTeamInfo[]>('/me/teams');
    MY_TEAMS = list.map(({ id, name, short, initials, sport, role }) => ({ id, name, short, initials, sport, role }));
  } catch {
    // Offline or signed out: keep what was read.
  }
  return MY_TEAMS;
}
/** The player's team in a sport (undefined when they have none). */
export async function myTeamFor(sport: string): Promise<MyTeamInfo | undefined> {
  return (await myTeams()).find((t) => t.sport === sport);
}

/** Newest first (by when it was sent). */
export function orderChallenges(rows: TeamChallengeRow[]): TeamChallengeRow[] {
  return [...rows].sort((a, b) => b.createdAt - a.createdAt);
}

/** Every team challenge of all the player's teams (Profile → Challenge history), newest first. */
export async function allMyTeamChallenges(): Promise<TeamChallengeRow[]> {
  await load();
  tick();
  return orderChallenges(await withSources(HISTORY));
}

const RANKED = new Map<string, RankedTeamRow & { usual?: Usual[] }>();
export async function topTeams(sport: string, f: RankFilters, centre?: LatLng): Promise<RankedTeamRow[]> {
  const rows = await tournamentApi.get<(RankedTeamRow & { usual?: Usual[] })[]>('/rankings/teams', {
    query: { sport, withinKm: centre ? (f.withinKm ?? undefined) : undefined, season: f.season, level: f.level ?? undefined, lat: centre?.lat, lng: centre?.lng },
  });
  const out = rows.map((r) => ({ ...r, distanceKm: r.distanceKm ?? undefined }));
  for (const r of out) RANKED.set(r.id, r);
  return out;
}

/** One team with its place in its sport (no distance or level filter), or undefined. */
export async function rankedTeam(teamId: string, centre?: LatLng): Promise<RankedTeamRow | undefined> {
  const team = await tournamentApi.get<{ sport: string }>(`/teams/${encodeURIComponent(teamId)}`).catch(() => null);
  if (!team) return undefined;
  return (await topTeams(team.sport, { withinKm: null, season: 'season', level: null }, centre)).find((r) => r.id === teamId);
}
/** The ranked team behind a squad: same name, same sport. TODO(api): squads and ranked teams share one id. */
export const teamIdFor = (name: string, sport: string): string | undefined =>
  [...RANKED.values()].find((t) => t.sport === sport && t.name === name)?.id;

export const groundById = (id: string): Ground | undefined => GROUNDS.find((x) => x.id === id);

/** Sends a team challenge: saved straight away as Pending; the server tells the opponent's captain. */
export async function sendTeamChallenge(input: {
  fromTeamId: string;
  opponent: RankedTeamRow;
  sport: string;
  date: string;
  time: string;
  groundId: string;
}): Promise<TeamChallengeRow> {
  const row = fromServer(
    await tournamentApi.post<ServerRow>(`/teams/${encodeURIComponent(input.fromTeamId)}/challenges`, {
      opponentId: input.opponent.id,
      date: input.date,
      time: input.time,
      groundId: input.groundId,
    }),
  );
  hold(row);
  return row;
}

/** Sends a challenge to a player (POST /challenges). */
export async function sendPlayerRow(body: object): Promise<TeamChallengeRow> {
  const d = await tournamentApi.post<{ row: ServerRow }>('/challenges', body);
  const row = fromServer(d.row);
  hold(row);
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
  tick();
  let row = HISTORY.find((h) => h.id === id);
  if (!row && onServer(id)) row = await challengeById(id);
  if (!row) return undefined;
  if (onServer(id)) {
    const team = (await myTeams()).find((t) => t.id === row.fromTeamId) ?? fallbackTeam ?? { id: String(row.fromTeamId), name: 'Your team' };
    if (row.status !== 'pending') return { ok: false, reason: row.status, row };
    const res = await act(id, 'withdraw');
    if (res.ok) return { ok: true, row: res.row, notice: withdrawNotice(team.name, row) };
    return res.row ? { ok: false, reason: res.row.status, row: res.row } : undefined;
  }
  // The withdrawing team is the challenge's own team (the sender), whatever page it was removed from.
  const team = myTeamById(row.fromTeamId) ?? fallbackTeam ?? { id: String(row.fromTeamId), name: 'Your team' };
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
/** The player's own team by id, once `myTeams` has read them. */
export const myTeamById = (id: string): MyTeamInfo | undefined => MY_TEAMS.find((t) => t.id === id);
/** The player's role in the team a challenge belongs to. */
export const roleFor = (fromTeamId: string) => myTeamById(fromTeamId)?.role ?? 'member';
/** Team: only a captain or admin can answer, enter, confirm or dispute. Player / Open / Fitness: the player. */
export const canManageResult = (row: Pick<TeamChallengeRow, 'fromTeamId' | 'category'>) => row.category !== 'team' || roleFor(row.fromTeamId) !== 'member';
/** A result waits on the player: one to enter, or the other side's to confirm. */
export const needsAction = (row: Pick<TeamChallengeRow, 'status' | 'fromTeamId' | 'category'>) => row.status === 'result_pending' && canManageResult(row);

export type ResultAction = { ok: true; row: TeamChallengeRow } | { ok: false; reason: 'not-allowed' | 'changed'; row?: TeamChallengeRow };
/** An answer to a server challenge. The server checks who may act and that nothing changed meanwhile. */
async function act(id: string, path: string, body?: object): Promise<ResultAction> {
  try {
    const d = await tournamentApi.post<{ row: ServerRow }>(`/challenges/${id}/${path}`, body);
    const row = fromServer(d.row);
    hold(row);
    return { ok: true, row };
  } catch (e) {
    if (!isApiError(e) || ![403, 404, 409].includes(e.status)) throw e;
    await load();
    return { ok: false, reason: e.status === 403 ? 'not-allowed' : 'changed', row: HISTORY.find((h) => h.id === id) };
  }
}
async function update(id: string, ok: (r: TeamChallengeRow) => boolean, change: (r: TeamChallengeRow) => TeamChallengeRow): Promise<ResultAction> {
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
  onServer(id) ? act(id, 'accept') : update(
    id,
    (r) => r.status === 'pending' && r.direction === 'received',
    // Player challenges: the sender still confirms that the match is on.
    (r) => ({ ...r, status: 'accepted', ...(r.category === 'player' ? { needsConfirm: 'them' as const } : null) }),
  );
/** Decline a received Pending challenge → Declined (history only); their captain is told. */
export const declineTeamChallenge = (id: string) =>
  onServer(id) ? act(id, 'decline') : update(
    id,
    (r) => r.status === 'pending' && r.direction === 'received',
    (r) => ({ ...r, status: 'declined', closedAt: Date.now() }),
  );
export const enterResult = (id: string, score: Score) =>
  onServer(id) ? act(id, 'result', { us: Math.max(0, score.us), them: Math.max(0, score.them) }) : update(
    id,
    (r) => r.status === 'result_pending' && r.enteredBy !== 'them',
    (r) => ({ ...r, status: 'awaiting_confirm', score: { us: Math.max(0, score.us), them: Math.max(0, score.them) }, enteredBy: 'us', resultAt: Date.now() }),
  );
/** Confirm the other captain's result → Completed, verified by both; points count. */
export const confirmResult = (id: string) =>
  onServer(id) ? act(id, 'result/confirm') : update(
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
  if (onServer(id)) return act(id, 'withdraw');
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
  onServer(id) ? act(id, 'result/dispute', { reason: reason.trim().slice(0, DISPUTE_REASON_MAX) }) : update(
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
const WITHDRAWALS: Log = {};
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

// ── When: both teams' usual availability ───────────────────────────────────
/** A weekly slot a team usually plays: day of week (0 = Sun) + "HH:MM". */
export type Usual = { dow: number; time: string };
const WEEKEND_MORNINGS: Usual[] = [
  { dow: 6, time: '07:00' },
  { dow: 0, time: '07:00' },
];
/** When a team usually plays; weekend mornings until it is known. TODO(api): from the team. */
export const usualFor = (teamId?: string): Usual[] => {
  const usual = RANKED.get(teamId ?? '')?.usual;
  return usual?.length ? usual : WEEKEND_MORNINGS;
};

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
const FREE = new Map<string, GroundOption[]>();
const slot = (sport: string, date: string, time: string) => `${sport}|${date}|${time}`;
/** Reads the grounds for a sport with their availability at date + time, nearest first. */
export async function loadGrounds(sport: string, date: string, time: string, centre?: LatLng): Promise<GroundOption[]> {
  const list = await tournamentApi.get<(GroundOption & { lat?: number; lng?: number })[]>('/grounds/availability', { query: { sport, date, time, lat: centre?.lat, lng: centre?.lng } });
  for (const g of list) keepGround(g.id, g);
  const out = list.map((g) => ({ ...g, distanceKm: g.distanceKm ?? undefined }));
  FREE.set(slot(sport, date, time), out);
  return out;
}
/** What `loadGrounds` last read for that sport and time. */
export function groundsAt(sport: string, date: string, time: string, centre?: LatLng): GroundOption[] {
  void centre;
  return FREE.get(slot(sport, date, time)) ?? [];
}
/** Auto pick: the nearest free one (the list is already nearest / best-rated first). */
export const autoGround = (options: GroundOption[]) => options.find((o) => o.free);
