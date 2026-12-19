import { cardBucket } from './challengeLifecycle';
import { groundById, teamCode, type ChallengeCategory, type TeamChallengeRow } from './teamChallenges';
import { CORE_SPORTS } from '@/data/types';

/**
 * My challenges page (full history): one display status per challenge, filters, search and month
 * groups with played / won / lost / other counts. Pure, so the server can mirror it.
 * TODO(api): GET /me/challenges/history?category&sports[]&statuses[]&period&from=YYYY-MM-DD&to=YYYY-MM-DD&q&cursor
 * → months with counts (from / to only with period=custom).
 */
export type ShowStatus =
  'pending' | 'matchday' | 'upcoming' | 'won' | 'lost' | 'draw' | 'withdrawn' | 'removed' | 'declined' | 'expired' | 'result' | 'review' | 'cancelled' | 'forfeit' | 'finished';
/** Filterable statuses (filter sheet), in order. */
export const FILTER_STATUSES: ShowStatus[] = ['pending', 'matchday', 'upcoming', 'won', 'lost', 'draw', 'withdrawn', 'removed', 'declined', 'expired'];
/** Filter sheet: the app's four sports, then the Fitness activities. */
export const FILTER_SPORTS = [...CORE_SPORTS, 'running', 'walking', 'cycling'];
export type Period = 'month' | '3months' | 'year' | 'all' | 'custom';
export const PERIODS: { key: Period; label: string }[] = [
  { key: 'month', label: 'This month' },
  { key: '3months', label: '3 months' },
  { key: 'year', label: 'This year' },
  { key: 'all', label: 'All time' },
  { key: 'custom', label: 'Custom dates' },
];
/** `from` / `to` (YYYY-MM-DD, inclusive) apply only when period is 'custom'. */
export type BrowseFilters = { category: ChallengeCategory; sports: string[]; statuses: ShowStatus[]; period: Period; from?: string; to?: string; q: string };
export const NO_FILTERS: Omit<BrowseFilters, 'category' | 'q'> = { sports: [], statuses: [], period: 'all', from: undefined, to: undefined };

export function showStatus(r: TeamChallengeRow, today: string): ShowStatus {
  const b = cardBucket(r, today);
  if (b) return b;
  switch (r.status) {
    case 'completed':
      // Solo fitness and open challenges can finish without a winner: that is not a draw.
      return r.outcome ?? 'finished';
    case 'result_pending':
    case 'awaiting_confirm':
      return 'result';
    case 'disputed':
      return 'review';
    case 'withdrawn':
    case 'removed':
    case 'declined':
    case 'expired':
    case 'cancelled':
    case 'forfeit':
      return r.status;
    default:
      return 'upcoming';
  }
}

/** The sport used by the filter (fitness: running / walking). */
export const sportKey = (r: Pick<TeamChallengeRow, 'sport' | 'activity'>) => r.activity ?? r.sport;
const placeText = (r: TeamChallengeRow) => r.place ?? groundById(r.groundId).name;

const pad = (n: number) => String(n).padStart(2, '0');
export const ymdOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The date a custom range looks at: the match date, or the created date for pending challenges. */
export const rangeDate = (r: TeamChallengeRow) => (r.status === 'pending' ? ymdOf(new Date(r.createdAt)) : r.date);
/** Earliest pickable date: the player's first challenge (match or created date, whichever is earlier). */
export function firstChallengeDate(rows: TeamChallengeRow[], today: string) {
  return rows.reduce((min, r) => {
    const c = ymdOf(new Date(r.createdAt));
    const d = r.date < c ? r.date : c;
    return d < min ? d : min;
  }, today);
}
/**
 * Custom range rules: neither date after today or before the first challenge; From after To → swapped.
 * Defaults: From = first day of last month, To = today.
 */
export function customRange(from: string | undefined, to: string | undefined, today: string, earliest: string): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number);
  const lastMonth = new Date(y!, m! - 2, 1);
  const clamp = (d: string) => (d > today ? today : d < earliest ? earliest : d);
  const a = clamp(from ?? ymdOf(lastMonth));
  const b = clamp(to ?? today);
  return a <= b ? { from: a, to: b } : { from: b, to: a };
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-11-01" → "1 Nov 2026" */
export function dayLabel(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${d} ${MON[m! - 1]} ${y}`;
}
/** The page's period chip: "This month" or "1 Nov 2026 – 11 Dec 2026". */
export function periodLabel(f: Pick<BrowseFilters, 'period' | 'from' | 'to'>) {
  if (f.period === 'custom' && f.from && f.to) return `${dayLabel(f.from)} – ${dayLabel(f.to)}`;
  return PERIODS.find((p) => p.key === f.period)!.label;
}

function inPeriod(date: string, p: Period, today: string) {
  if (p === 'all' || p === 'custom') return true;
  if (p === 'month') return date.slice(0, 7) === today.slice(0, 7);
  if (p === 'year') return date.slice(0, 4) === today.slice(0, 4);
  // 3 months: this month and the two before it (and anything later).
  const [y, m] = today.split('-').map(Number);
  const from = new Date(y!, m! - 3, 1);
  return date >= `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-01`;
}

/** Name, team ID (MM-####), sport or place. */
export function matchesQuery(r: TeamChallengeRow, q: string) {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  const hay = [r.opponent.name, r.opponent.short, r.title ?? '', r.category === 'team' ? teamCode(r.opponent.id) : '', r.sport, r.activity ?? '', placeText(r)]
    .join(' ')
    .toLowerCase();
  return hay.includes(t) || hay.includes(t.replace(/^mm-?/, 'mm-'));
}

export function matches(r: TeamChallengeRow, f: BrowseFilters, today: string) {
  return (
    r.category === f.category &&
    (f.sports.length === 0 || f.sports.includes(sportKey(r))) &&
    (f.statuses.length === 0 || f.statuses.includes(showStatus(r, today))) &&
    inPeriod(r.date, f.period, today) &&
    (f.period !== 'custom' || !f.from || !f.to || (rangeDate(r) >= f.from && rangeDate(r) <= f.to)) &&
    matchesQuery(r, f.q)
  );
}

const ALL_SHOW: ShowStatus[] = [
  'pending',
  'matchday',
  'upcoming',
  'won',
  'lost',
  'draw',
  'withdrawn',
  'removed',
  'declined',
  'expired',
  'result',
  'review',
  'cancelled',
  'forfeit',
];
/**
 * Month stat tiles as status filters (the same STATUS state as the filter sheet):
 * Played = Won + Lost + Draw · Won · Lost · Other = everything that isn't a played result.
 */
export const STAT_SETS = {
  played: ['won', 'lost', 'draw'],
  won: ['won'],
  lost: ['lost'],
  other: ALL_SHOW.filter((x) => x !== 'won' && x !== 'lost' && x !== 'draw'),
} satisfies Record<string, ShowStatus[]>;
export type StatKey = keyof typeof STAT_SETS;
export const STAT_LABEL: Record<StatKey, string> = { played: 'Played', won: 'Won', lost: 'Lost', other: 'Other' };
/** Which tile (if any) the selected statuses are exactly. */
export function statOf(statuses: ShowStatus[]): StatKey | undefined {
  const set = new Set(statuses);
  return (Object.keys(STAT_SETS) as StatKey[]).find((k) => STAT_SETS[k].length === set.size && STAT_SETS[k].every((x) => set.has(x)));
}

/** Active filters ("Cricket ×", "Won ×", "This month ×"); a tile's statuses count as one. */
export function activeCount(f: Pick<BrowseFilters, 'sports' | 'statuses' | 'period'>) {
  return f.sports.length + (f.statuses.length && statOf(f.statuses) ? 1 : f.statuses.length) + (f.period === 'all' ? 0 : 1);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export type MonthGroup = { key: string; title: string; data: TeamChallengeRow[]; played: number; won: number; lost: number; other: number; total: number };
/** Month groups by match date, newest month first; newest match first inside a month. */
export function byMonth(rows: TeamChallengeRow[], today: string): MonthGroup[] {
  const map = new Map<string, TeamChallengeRow[]>();
  for (const r of [...rows].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`) || b.createdAt - a.createdAt)) {
    const k = r.date.slice(0, 7);
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, data]) => {
      const st = data.map((r) => showStatus(r, today));
      const won = st.filter((s) => s === 'won').length;
      const lost = st.filter((s) => s === 'lost').length;
      const played = won + lost + st.filter((s) => s === 'draw').length;
      const [y, m] = key.split('-').map(Number);
      return { key, title: `${MONTHS[m! - 1]} ${y}`, data, played, won, lost, other: data.length - won - lost, total: data.length };
    });
}

/**
 * Challenge again: everyone the player has a finished (verified) match against, per type, with
 * their record and last result. TODO(api): GET /challenges/opponents?type&sort →
 * [{opponentId, name, logoUrl, color, initials, won, lost, draw, lastResult, lastPlayedAt}].
 */
export type AgainSort = 'recent' | 'most' | 'lost';
export type Opponent = {
  id: string;
  name: string;
  short: string;
  initials: string;
  category: ChallengeCategory;
  sport: string;
  won: number;
  lost: number;
  draw: number;
  last: 'won' | 'lost' | 'draw';
  lastPlayedAt: string;
};
export function opponentsOf(rows: TeamChallengeRow[], category: ChallengeCategory | 'all', sort: AgainSort, q = ''): Opponent[] {
  const by = new Map<string, Opponent>();
  const hit = new Set<string>();
  const done = rows
    .filter((r) => r.status === 'completed' && r.outcome && (category === 'all' || r.category === category))
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  for (const r of done) {
    const k = `${r.category}:${r.opponent.id}`;
    if (matchesQuery(r, q)) hit.add(k);
    const o = by.get(k) ?? {
      id: r.opponent.id,
      name: r.opponent.name,
      short: r.opponent.short,
      initials: r.opponent.initials,
      category: r.category,
      sport: r.sport,
      won: 0,
      lost: 0,
      draw: 0,
      last: r.outcome!,
      lastPlayedAt: r.date,
    };
    o[r.outcome!] += 1;
    by.set(k, o);
  }
  const list = [...by.entries()].filter(([k]) => hit.has(k)).map(([, o]) => o);
  const recent = (a: Opponent, b: Opponent) => b.lastPlayedAt.localeCompare(a.lastPlayedAt);
  if (sort === 'most') return list.sort((a, b) => b.won + b.lost + b.draw - (a.won + a.lost + a.draw) || recent(a, b));
  if (sort === 'lost') return list.filter((o) => o.lost > 0).sort((a, b) => b.lost - a.lost || recent(a, b));
  return list.sort(recent);
}
