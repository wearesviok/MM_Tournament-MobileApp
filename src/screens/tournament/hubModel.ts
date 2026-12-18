import { totals, winnerOf } from '@/components/live/matchCentreModel';
import type { Match, Team, Tournament } from '@/data';
import { sportConfig } from '@/organise/config';
import { pointsTable } from '@/organise/ops';
import type { Match as TableMatch, TableRow } from '@/organise/types';

type Stage = { kind: 'group'; group: string } | { kind: 'knockout'; round: string; code: string } | { kind: 'league' };

/** Reads the stage text: "Group A", "Quarter-final 3", "Matchday 5". */
export function stageOf(stage = ''): Stage {
  const g = stage.match(/^(?:Group|Pool)\s+(\w+)/i);
  if (g) return { kind: 'group', group: g[1]! };
  const clean = stage.replace(/\s*\(.*\)$/, '');
  if (!/final|round of \d+/i.test(clean)) return { kind: 'league' };
  const n = /final/i.test(clean) ? (clean.match(/\s(\d+)$/)?.[1] ?? '') : '';
  const round = n ? clean.slice(0, -n.length).trim() : clean;
  const short = /^quarter/i.test(round) ? 'QF' : /^semi/i.test(round) ? 'SF' : round;
  return { kind: 'knockout', round, code: [short, n].filter(Boolean).join(' ') };
}
/** Short stage for a narrow space: "QF 3", "Group A". */
export const shortStage = (stage?: string) => {
  const s = stageOf(stage);
  return s.kind === 'knockout' ? s.code : (stage ?? '');
};

const roundRank = (round: string) => (/^quarter/i.test(round) ? 2 : /^semi/i.test(round) ? 3 : /^final$/i.test(round) ? 5 : /final/i.test(round) ? 4 : 1);
const byStart = (a: Match, b: Match) => a.startTime.localeCompare(b.startTime);

/** "Today", "Tomorrow", "Yesterday" or "Wed 16 Dec". */
export function dayOf(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-US', o);
  return `${part({ weekday: 'short' })} ${d.getDate()} ${part({ month: 'short' })}`;
}

export type DayGroup = { day: string; matches: Match[] };
export function byDay(list: Match[], now = new Date()): DayGroup[] {
  const out: DayGroup[] = [];
  for (const m of list) {
    const day = dayOf(m.startTime, now);
    const last = out.at(-1);
    if (last?.day === day) last.matches.push(m);
    else out.push({ day, matches: [m] });
  }
  return out;
}

export type Standings = { title: string; rows: (TableRow & { through: boolean })[] };
export type Hub = {
  live: Match[];
  fixtures: DayGroup[];
  results: DayGroup[];
  standings: Standings[];
  /** "Top 2 go to the quarter-finals", when the next round shows it. */
  throughNote: string;
  knockout: { round: string; matches: Match[] }[];
};

/** The shared points logic works on the organiser's match shape. */
function tableMatch(m: Match): TableMatch {
  const st = stageOf(m.stage);
  const t = totals(m);
  const win = winnerOf(m);
  // A side bowled out counts its full overs in the run rate.
  const overs = (s: 'home' | 'away') => {
    if (m.score.kind !== 'cricket') return null;
    const inn = m.score[s];
    return inn ? (inn.wickets >= 10 ? (m.score.maxOvers ?? 20) : parseFloat(inn.overs)) : null;
  };
  return {
    id: m.id,
    tournamentId: m.tournamentId ?? '',
    code: '',
    stage: st.kind,
    group: st.kind === 'group' ? st.group : null,
    round: 0,
    roundLabel: m.stage ?? '',
    homeId: m.homeTeamId,
    awayId: m.awayTeamId,
    date: m.startTime.slice(0, 10),
    time: '',
    venueId: null,
    venueName: '',
    status: m.status === 'completed' ? 'completed' : 'upcoming',
    score: m.status === 'completed' && t ? { home: t[0], away: t[1], homeOvers: overs('home'), awayOvers: overs('away') } : null,
    winnerId: win ? (win === 'home' ? m.homeTeamId : m.awayTeamId) : null,
    confirmed: m.status === 'completed',
    summary: m.result ?? '',
    referee: null,
    scorer: null,
    live: null,
  };
}

/** Everything the tournament page shows, worked out from its matches. */
export function buildHub(t: Pick<Tournament, 'sport' | 'teamIds'>, matches: Match[], getTeam: (id: string) => Team, now = new Date()): Hub {
  const sorted = [...matches].sort(byStart);
  const knock = sorted.filter((m) => stageOf(m.stage).kind === 'knockout');

  const groupOf = new Map<string, string>();
  const titles = new Map<string, string>();
  for (const m of sorted) {
    const st = stageOf(m.stage);
    if (st.kind !== 'group') continue;
    titles.set(st.group, m.stage!);
    for (const id of [m.homeTeamId, m.awayTeamId]) groupOf.set(id, st.group);
  }
  const hasGroups = groupOf.size > 0;
  // With groups, only teams drawn in one; a league lists every team, also before its first game.
  const ids = hasGroups ? [...groupOf.keys()] : [...new Set([...t.teamIds, ...sorted.flatMap((m) => [m.homeTeamId, m.awayTeamId])])].filter(Boolean);
  const table = pointsTable(
    t.sport,
    ids.map((id) => ({ id, name: getTeam(id).name, group: groupOf.get(id) ?? null })),
    sorted.map(tableMatch),
  );

  const rounds = new Map<string, Match[]>();
  for (const m of knock) {
    const st = stageOf(m.stage);
    if (st.kind === 'knockout') rounds.set(st.round, [...(rounds.get(st.round) ?? []), m]);
  }
  const knockout = [...rounds].map(([round, list]) => ({ round, matches: list })).sort((a, b) => roundRank(a.round) - roundRank(b.round));
  for (const k of knockout) k.matches.sort((a, b) => (a.stage ?? '').localeCompare(b.stage ?? '', 'en', { numeric: true }));

  // Who goes through is only claimed when the next round takes the same number from every group.
  const places = (knockout[0]?.matches.length ?? 0) * 2;
  const each = hasGroups && places && places % table.length === 0 ? places / table.length : 0;
  return {
    live: sorted.filter((m) => m.status === 'live'),
    fixtures: byDay(
      sorted.filter((m) => m.status === 'scheduled'),
      now,
    ),
    results: byDay(
      sorted.filter((m) => m.status === 'completed').reverse(),
      now,
    ),
    standings: table.map((g) => ({ title: g.group ? (titles.get(g.group) ?? `Group ${g.group}`) : '', rows: g.rows.map((r, i) => ({ ...r, through: i < each })) })),
    throughNote: each ? `Top ${each} go to the ${knockout[0]!.round.toLowerCase()}${/final$/i.test(knockout[0]!.round) && knockout[0]!.matches.length > 1 ? 's' : ''}` : '',
    knockout,
  };
}

/** The table's own columns for a sport: draws only where they can happen, and its tie-break. */
export function tableColumns(sport: string, rows: TableRow[]) {
  const sc = sportConfig(sport)?.scoring;
  const kind = sc?.tieBreakKind ?? 'difference';
  const sign = (n: number, s: string) => (n > 0 ? `+${s}` : s.replace('-', '−'));
  return {
    // Cricket games rarely tie: the column appears only once one has.
    draws: kind === 'nrr' ? rows.some((r) => r.drawn > 0) : !!sc?.draws,
    tieLabel: sc?.tieBreakShort ?? 'Diff',
    tie: (r: TableRow) => (kind === 'nrr' ? sign(r.tieBreak, r.tieBreak.toFixed(2)) : kind === 'ratio' ? r.tieBreak.toFixed(2) : sign(r.tieBreak, String(r.tieBreak))),
  };
}
