import { cardBucket } from './challengeLifecycle';
import { groundById, teamCode, type ChallengeCategory, type TeamChallengeRow } from './teamChallenges';

/**
 * My challenges page (full history): one display status per challenge, filters, search and month
 * groups with played / won / lost / other counts. Pure, so the server can mirror it.
 * TODO(api): GET /me/challenges/history?category&sports[]&statuses[]&period&q&cursor → months with counts.
 */
export type ShowStatus =
  'pending' | 'matchday' | 'upcoming' | 'won' | 'lost' | 'draw' | 'withdrawn' | 'removed' | 'declined' | 'expired' | 'result' | 'review' | 'cancelled' | 'forfeit';
/** Filterable statuses (filter sheet), in order. */
export const FILTER_STATUSES: ShowStatus[] = ['pending', 'matchday', 'upcoming', 'won', 'lost', 'draw', 'withdrawn', 'removed', 'declined', 'expired'];
export const FILTER_SPORTS = ['cricket', 'football', 'volleyball', 'badminton', 'pickleball', 'cycling', 'running', 'walking'];
export type Period = 'month' | '3months' | 'year' | 'all';
export const PERIODS: { key: Period; label: string }[] = [
  { key: 'month', label: 'This month' },
  { key: '3months', label: '3 months' },
  { key: 'year', label: 'This year' },
  { key: 'all', label: 'All time' },
];
export type BrowseFilters = { category: ChallengeCategory; sports: string[]; statuses: ShowStatus[]; period: Period; q: string };
export const NO_FILTERS: Omit<BrowseFilters, 'category' | 'q'> = { sports: [], statuses: [], period: 'all' };

export function showStatus(r: TeamChallengeRow, today: string): ShowStatus {
  const b = cardBucket(r, today);
  if (b) return b;
  switch (r.status) {
    case 'completed':
      return r.outcome ?? 'draw';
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

function inPeriod(date: string, p: Period, today: string) {
  if (p === 'all') return true;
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
    matchesQuery(r, f.q)
  );
}

/** Active filter chips ("Cricket ×", "Won ×", "This month ×"). */
export function activeCount(f: Pick<BrowseFilters, 'sports' | 'statuses' | 'period'>) {
  return f.sports.length + f.statuses.length + (f.period === 'all' ? 0 : 1);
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
