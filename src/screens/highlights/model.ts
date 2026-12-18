import { winnerOf } from '@/components/live/matchCentreModel';
import { data, VIDEO_CATEGORIES, type CricketInnings, type Highlight, type Match, type PlayerPerformance, type PublicPlayer, type Sport, type Team, type Tournament, type VideoCategory } from '@/data';
import { buildHub } from '@/screens/tournament/hubModel';

export type PlayerCard = {
  p: PublicPlayer;
  sport: Sport;
  position?: string;
  /** The team or pair; nobody's "team" in individual sports. */
  team?: Team;
  tournaments: Tournament[];
  videos: Highlight[];
  views: number;
  /** Matches where this player was player of the match, newest first. */
  awards: Match[];
};
export type TeamCard = {
  team: Team;
  sport: Sport;
  tournaments: Tournament[];
  matches: Match[];
  played: number;
  won: number;
  lost: number;
  drawn: number;
  /** Place in the points table: "2nd in Group A". */
  rank?: { place: number; group: string };
  titles: Tournament[];
  players: PlayerCard[];
  videos: Highlight[];
  views: number;
};
export type Catalog = {
  tournaments: Map<string, Tournament>;
  matches: Map<string, Match>;
  /** Newest first. */
  videos: Highlight[];
  players: Map<string, PlayerCard>;
  teams: Map<string, TeamCard>;
  teamName: (id: string) => string;
};

export const matchName = (m: Match, name: (id: string) => string) => `${m.homeTeamId ? name(m.homeTeamId) : (m.placeholder?.home ?? 'TBD')} v ${m.awayTeamId ? name(m.awayTeamId) : (m.placeholder?.away ?? 'TBD')}`;
function wonBy(m: Match, teamId: string): 'won' | 'lost' | 'drawn' | undefined {
  if (m.status !== 'completed') return undefined;
  const w = winner(m);
  return !w ? 'drawn' : w === teamId ? 'won' : 'lost';
}
function winner(m: Match): string | undefined {
  const side = winnerOf(m);
  return side && (side === 'home' ? m.homeTeamId : m.awayTeamId);
}
const sum = (v: Highlight[]) => v.reduce((n, x) => n + x.views, 0);

/** Links every video, match, player and team by id. Nothing is matched by name. */
export function buildCatalog(src: { tournaments: Tournament[]; matches: Match[]; videos: Highlight[]; players: PublicPlayer[]; teams: Team[] }): Catalog {
  const videos = [...src.videos].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || b.views - a.views);
  const byStart = [...src.matches].sort((a, b) => b.startTime.localeCompare(a.startTime));
  const teamById = new Map(src.teams.map((t) => [t.id, t]));
  const tournamentsOf = (teamId?: string) => (teamId ? src.tournaments.filter((t) => t.teamIds.includes(teamId)) : []);

  const players = new Map<string, PlayerCard>();
  for (const p of src.players) {
    const main = p.sports[0];
    if (!main) continue;
    const own = videos.filter((v) => v.playerIds.includes(p.id));
    const team = p.teamId ? teamById.get(p.teamId) : undefined;
    players.set(p.id, { p, sport: main.sport, position: main.position, team: team?.solo ? undefined : team, tournaments: tournamentsOf(p.teamId), videos: own, views: sum(own), awards: byStart.filter((m) => m.playerOfMatchId === p.id) });
  }

  const ranks = new Map<string, TeamCard['rank']>();
  for (const t of src.tournaments) {
    const own = src.matches.filter((m) => m.tournamentId === t.id);
    if (!own.some((m) => m.status === 'completed')) continue;
    for (const g of buildHub(t, own, (id) => teamById.get(id) ?? data.getTeam(id)).standings) g.rows.forEach((r, i) => r.played > 0 && ranks.set(r.entryId, { place: i + 1, group: g.title || t.name }));
  }

  const teams = new Map<string, TeamCard>();
  for (const team of src.teams) {
    if (team.solo) continue;
    const matches = byStart.filter((m) => m.homeTeamId === team.id || m.awayTeamId === team.id);
    const tournaments = tournamentsOf(team.id);
    const sport = matches[0]?.sport ?? tournaments[0]?.sport;
    if (!sport) continue;
    const own = videos.filter((v) => v.teamIds.includes(team.id));
    const count = (r: string) => matches.filter((m) => wonBy(m, team.id) === r).length;
    const titles = matches.filter((m) => /^final$/i.test(m.stage ?? '') && wonBy(m, team.id) === 'won').map((m) => src.tournaments.find((t) => t.id === m.tournamentId));
    teams.set(team.id, {
      team,
      sport,
      tournaments,
      matches,
      played: matches.filter((m) => m.status === 'completed').length,
      won: count('won'),
      lost: count('lost'),
      drawn: count('drawn'),
      rank: ranks.get(team.id),
      titles: titles.filter((t) => !!t),
      players: [...players.values()].filter((x) => x.team?.id === team.id),
      videos: own,
      views: sum(own),
    });
  }
  return { tournaments: new Map(src.tournaments.map((t) => [t.id, t])), matches: new Map(byStart.map((m) => [m.id, m])), videos, players, teams, teamName: (id) => teamById.get(id)?.name ?? data.getTeam(id).name };
}

export async function loadCatalog(): Promise<Catalog> {
  const [tournaments, matches, videos, players, teams] = await Promise.all([data.listTournaments(), data.listMatches(), data.listHighlights(), data.listPlayers(), data.listTeams()]);
  return buildCatalog({ tournaments, matches, videos, players, teams });
}

/* ── search and filters ── */
export type DateRange = 'today' | 'week' | 'month';
export type Filters = { sport?: Sport; tournamentId?: string; teamId?: string; category?: VideoCategory; date?: DateRange };
const DAY = 86400000;

/** Every typed word must appear somewhere in the texts. */
const hit = (q: string, texts: (string | undefined)[]) => {
  const all = texts.filter(Boolean).join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => all.includes(w));
};
const tName = (c: Catalog, id?: string) => (id ? c.tournaments.get(id)?.name : undefined);
const matchTexts = (c: Catalog, m: Match) => [matchName(m, c.teamName), tName(c, m.tournamentId), m.stage];
function inRange(iso: string, range: DateRange | undefined, now: number): boolean {
  if (!range) return true;
  if (range === 'today') return new Date(iso).toDateString() === new Date(now).toDateString();
  return now - Date.parse(iso) <= (range === 'week' ? 7 : 30) * DAY;
}

/** Category and date are about videos and don't touch matches. */
export const filterMatches = (c: Catalog, f: Filters, q = '') =>
  [...c.matches.values()].filter((m) => (!f.sport || m.sport === f.sport) && (!f.tournamentId || m.tournamentId === f.tournamentId) && (!f.teamId || m.homeTeamId === f.teamId || m.awayTeamId === f.teamId) && hit(q, matchTexts(c, m)));
export const filterVideos = (c: Catalog, f: Filters, q = '', now = Date.now()) =>
  c.videos.filter((v) => {
    const m = v.matchId ? c.matches.get(v.matchId) : undefined;
    return (
      (!f.sport || v.sport === f.sport) &&
      (!f.tournamentId || v.tournamentId === f.tournamentId) &&
      (!f.teamId || v.teamIds.includes(f.teamId)) &&
      (!f.category || v.category === f.category) &&
      inRange(v.publishedAt, f.date, now) &&
      hit(q, [v.title, tName(c, v.tournamentId), m && matchName(m, c.teamName), ...v.teamIds.map(c.teamName), ...v.playerIds.map((id) => c.players.get(id)?.p.displayName)])
    );
  });
/** Videos, matches, players and teams for one search. */
export const searchAll = (c: Catalog, q: string, f: Filters = {}) => {
  const among = (ts: Tournament[]) => !f.tournamentId || ts.some((t) => t.id === f.tournamentId);
  return {
    videos: filterVideos(c, f, q),
    matches: filterMatches(c, f, q).filter((m) => m.homeTeamId && m.awayTeamId),
    players: [...c.players.values()].filter((x) => (!f.sport || x.sport === f.sport) && among(x.tournaments) && (!f.teamId || x.team?.id === f.teamId) && hit(q, [x.p.displayName, x.team?.name, ...x.tournaments.map((t) => t.name)])),
    teams: [...c.teams.values()].filter((x) => (!f.sport || x.sport === f.sport) && among(x.tournaments) && (!f.teamId || x.team.id === f.teamId) && hit(q, [x.team.name, ...x.tournaments.map((t) => t.name)])),
  };
};
/** Finished games, newest first. */
export const finishedMatches = (c: Catalog, sport?: string, q = '') => filterMatches(c, { sport: sport as Sport | undefined }, q).filter((m) => m.status === 'completed');
/** Games still to come from today up to the day after tomorrow, soonest first. Later ones are on the tournament's page. */
export function nextMatches(list: Match[], now = new Date()): Match[] {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3).getTime();
  return list.filter((m) => m.status === 'scheduled' && Date.parse(m.startTime) < end).sort((a, b) => a.startTime.localeCompare(b.startTime));
}
/** Categories that have something to show. */
export const categoriesIn = (videos: Highlight[]) => VIDEO_CATEGORIES.filter((k) => videos.some((v) => v.category === k));

/* ── statistics of one live game ── */
export type MatchStat = { key: 'winChance' | 'runRate' | 'wicketsLost' | 'possession' | 'goals' | 'cards' | 'thisGame' | 'gamesWon' | 'totalPoints'; home: number; away: number; percent?: boolean };
const add = (v: number[]) => v.reduce((a, b) => a + b, 0);
/** "17.3" overs are 17 and a half. */
const runRate = (i: CricketInnings) => {
  const [o, b] = i.overs.split('.').map(Number);
  const balls = (o || 0) * 6 + (b || 0);
  return balls ? Math.round((i.runs / balls) * 60) / 10 : 0;
};
/** Only numbers the score, events and live feed really hold. */
export function matchStats(m: Match): MatchStat[] {
  const s = m.score;
  const pct = m.live?.statPercentHome;
  const share = (key: 'winChance' | 'possession'): MatchStat[] => (pct === undefined ? [] : [{ key, home: pct, away: 100 - pct, percent: true }]);
  if (s.kind === 'cricket') {
    const both = s.home && s.away;
    return [...share('winChance'), ...(both ? [{ key: 'runRate' as const, home: runRate(s.home!), away: runRate(s.away!) }, { key: 'wicketsLost' as const, home: s.home!.wickets, away: s.away!.wickets }] : [])];
  }
  if (s.kind === 'goals') {
    const cards = (side: 'home' | 'away') => m.events.filter((e) => e.type === 'card' && e.side === side).length;
    return [...share('possession'), { key: 'goals', home: s.home, away: s.away }, { key: 'cards', home: cards('home'), away: cards('away') }];
  }
  if (!s.home.length) return [];
  // The last game is still being played, so nobody has won it yet.
  const won = (a: number[], b: number[]) => a.slice(0, -1).filter((p, i) => p > (b[i] ?? 0)).length;
  return [
    { key: 'thisGame', home: s.home.at(-1) ?? 0, away: s.away.at(-1) ?? 0 },
    { key: 'gamesWon', home: won(s.home, s.away), away: won(s.away, s.home) },
    { key: 'totalPoints', home: add(s.home), away: add(s.away) },
  ];
}

/** Same match first, then same player, team, tournament, sport. */
export function relatedTo(v: Highlight, c: Catalog, n = 6): Highlight[] {
  const score = (x: Highlight) =>
    (v.matchId && x.matchId === v.matchId ? 8 : 0) + (x.playerIds.some((p) => v.playerIds.includes(p)) ? 6 : 0) + (x.teamIds.some((t) => v.teamIds.includes(t)) ? 4 : 0) + (v.tournamentId && x.tournamentId === v.tournamentId ? 2 : 0) + (x.sport === v.sport ? 1 : 0);
  return c.videos
    .filter((x) => x.id !== v.id)
    .map((x) => ({ x, s: score(x) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((r) => r.x);
}

/** Awards first; videos marked as a best performance and views settle the rest. */
export const bestPlayers = (list: PlayerCard[]) => [...list].sort((a, b) => b.awards.length - a.awards.length || b.videos.filter((v) => v.tag).length - a.videos.filter((v) => v.tag).length || b.views - a.views);

const STATS: [keyof PlayerPerformance, string][] = [
  ['runs', 'Runs'],
  ['wickets', 'Wickets'],
  ['goals', 'Goals'],
  ['assists', 'Assists'],
  ['saves', 'Saves'],
  ['wins', 'Wins'],
  ['strikeRate', 'Strike rate'],
  ['winRate', 'Win rate'],
];
/** The numbers that exist for this player, most telling first. */
export const statsOf = (x: PlayerCard): { label: string; value: string }[] => {
  const perf = x.p.performance ?? {};
  const list = STATS.filter(([k]) => perf[k] !== undefined).map(([k, label]) => ({ k, label, value: `${perf[k]}${k === 'winRate' ? '%' : ''}` }));
  // A bowler's wickets come before the runs.
  if ((perf.wickets ?? 0) > 0) list.sort((a, b) => Number(b.k === 'wickets') - Number(a.k === 'wickets'));
  return list.map(({ label, value }) => ({ label, value }));
};
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
/** Players named in the team's line-ups who have no profile here. */
export function otherMembers(x: TeamCard): string[] {
  const names = new Set<string>();
  for (const m of x.matches) for (const l of m.lineups?.[m.homeTeamId === x.team.id ? 'home' : 'away'] ?? []) if (!l.playerId) names.add(l.name);
  return [...names];
}
/** The same list, beginning with `id` and carrying on around the end. */
export function startingAt<X extends { id: string }>(list: X[], id: string): X[] {
  const i = Math.max(
    0,
    list.findIndex((x) => x.id === id),
  );
  return [...list.slice(i), ...list.slice(0, i)];
}
