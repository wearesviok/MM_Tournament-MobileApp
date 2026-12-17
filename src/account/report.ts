/**
 * My Account report: every number on the main page (the four cards, matches played, won / drawn / lost, the meter and
 * the share picture) comes from here. Totals are always worked out from the dated, verified results, never stored per
 * day, so a corrected result changes every date at once. Pure functions: the server can run the same rules.
 */

/** A calendar day in the player's local time zone, `yyyy-mm-dd`. */
export type DayKey = string;
export type MatchOutcome = 'won' | 'drawn' | 'lost';
export type MatchSource = 'challenge' | 'tournament';

/** A played match with its result, from the player's side. */
export type PlayerMatch = {
  id: string;
  date: DayKey;
  time?: string; // "18:30"
  sport: string;
  source: MatchSource;
  opponent: string;
  outcome: MatchOutcome;
  /** Only verified results count (both captains, auto-confirmed or the tournament's official result). */
  verified: boolean;
  tournamentName?: string;
  /** Our side's name (team or pair). */
  us?: string;
  venue?: string;
  /** "21–18, 15–21, 21–17" or "2–1". */
  score?: string;
  playerOfMatch?: boolean;
  stats?: { label: string; us: number; them: number }[];
  /** Opens the challenge or tournament this match belongs to. */
  challengeId?: string;
  tournamentId?: string;
  /** Match report from the organiser or the scorer (TODO(api)). */
  reportUrl?: string;
};

/** A match that has not been played yet. */
export type ScheduledMatch = {
  id: string;
  date: DayKey;
  time?: string; // "18:30"; missing when the time is not set yet
  sport: string;
  source: MatchSource;
  /** "Team Smash vs Kaloor Smashers" or "Kochi Shuttle Open 2027, Round 1". */
  title: string;
  /** "Kadavanthra Indoor Court" or "Opponent to be drawn". */
  detail: string;
  us?: string;
  them?: string;
  /** For Directions. */
  venue?: string;
  challengeId?: string;
  tournamentId?: string;
};

/** Something with a date that counts up to a day: a finished tournament, an award. */
export type DatedItem = { id: string; date: DayKey };

export type AccountRecord = {
  matches: PlayerMatch[];
  upcoming: ScheduledMatch[];
  /** Tournaments the player finished (the day their last match ended). */
  tournaments: DatedItem[];
  awards: DatedItem[];
};

export type Report = {
  /** The day the totals run to: the selected day, or today for today and any later day. */
  asOf: DayKey;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  /** Whole percent, or null before the first match (shown as "–"). */
  winRate: number | null;
  tournaments: number;
  /** Challenge matches played. */
  challenges: number;
  awards: number;
};

/** Sports where a match always has a winner. A "drawn" result in one of these is not a valid result and never counts. */
const NO_DRAWS = new Set(['badminton', 'tennis', 'table-tennis', 'pickleball', 'volleyball', 'basketball', 'squash', 'throwball', 'kabaddi', 'chess']);
export const hasDraws = (sport: string) => !NO_DRAWS.has(sport.toLowerCase().replace(/[\s_]+/g, '-'));

const pad = (n: number) => String(n).padStart(2, '0');
/** The local calendar day of a moment (never UTC: 11:30 pm in Kochi is still that day). */
export const dayKey = (d: Date): DayKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (k: DayKey) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
export const addDays = (k: DayKey, n: number) => {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
/** Monday of the week that holds `k`. */
export const weekStart = (k: DayKey) => addDays(k, -((parseDay(k).getDay() + 6) % 7));
export const minDay = (a: DayKey, b: DayKey) => (a < b ? a : b);

/** Does this result count? Verified, and a draw only in a sport that has draws. */
export const counts = (m: PlayerMatch) => m.verified && (m.outcome !== 'drawn' || hasDraws(m.sport));

export const winRate = (won: number, played: number) => (played ? Math.round((won / played) * 100) : null);
export const winRateText = (rate: number | null) => (rate === null ? '–' : `${rate}%`);

/** Totals up to the END of `selected` (any later day than `today` gives today's totals). */
export function reportFor(rec: AccountRecord, selected: DayKey, today: DayKey): Report {
  const asOf = minDay(selected, today);
  const mine = rec.matches.filter((m) => counts(m) && m.date <= asOf);
  const won = mine.filter((m) => m.outcome === 'won').length;
  const drawn = mine.filter((m) => m.outcome === 'drawn').length;
  const lost = mine.filter((m) => m.outcome === 'lost').length;
  const upTo = (xs: DatedItem[]) => xs.filter((x) => x.date <= asOf).length;
  return {
    asOf,
    played: mine.length,
    won,
    drawn,
    lost,
    winRate: winRate(won, mine.length),
    tournaments: upTo(rec.tournaments),
    challenges: mine.filter((m) => m.source === 'challenge').length,
    awards: upTo(rec.awards),
  };
}

/** For an earlier day: what happened after it, up to today. */
export function sinceThen(rec: AccountRecord, selected: DayKey, today: DayKey) {
  const later = rec.matches.filter((m) => counts(m) && m.date > selected && m.date <= today);
  return { played: later.length, won: later.filter((m) => m.outcome === 'won').length };
}

/** What the report box shows for a day: its played match, or its scheduled one. */
export function dayEntry(rec: AccountRecord, day: DayKey): { played?: PlayerMatch; scheduled?: ScheduledMatch } {
  const played = rec.matches.filter((m) => counts(m) && m.date === day).at(-1);
  const scheduled = rec.upcoming.find((u) => u.date === day);
  return { played, scheduled };
}

/** Days with a lime dot: a counted result or a scheduled match. */
export function matchDays(rec: AccountRecord): Set<DayKey> {
  return new Set([...rec.matches.filter(counts).map((m) => m.date), ...rec.upcoming.map((u) => u.date)]);
}

/** The next scheduled match from today on. */
export function nextMatch(rec: AccountRecord, today: DayKey): ScheduledMatch | null {
  return [...rec.upcoming].filter((u) => u.date >= today).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))[0] ?? null;
}

/** First day with a counted result (before it every total is zero). */
export const firstMatchDay = (rec: AccountRecord): DayKey | null => rec.matches.filter(counts).reduce<DayKey | null>((a, m) => (a && a < m.date ? a : m.date), null);

export const METER_TRACK = 222;
const LABEL_H = 26;
const LABEL_STEP = 31;

/**
 * The meter: lost on top, then drawn, then won, each in proportion. Labels sit beside their segment and never overlap;
 * a label whose value is 0 is hidden.
 */
export function meterLayout(r: Pick<Report, 'played' | 'won' | 'drawn' | 'lost'>, track = METER_TRACK) {
  const px = (n: number) => (r.played ? Math.round((n / r.played) * track) : 0);
  const h = { lost: px(r.lost), drawn: px(r.drawn), won: px(r.won) };
  let y = 0;
  const put = (top: number, height: number) => {
    const v = Math.max(y, top + height / 2 - LABEL_H / 2);
    y = v + LABEL_STEP;
    return v;
  };
  const labels: { key: MatchOutcome; value: number; top: number }[] = [];
  if (r.lost) labels.push({ key: 'lost', value: r.lost, top: put(0, h.lost) });
  if (r.drawn) labels.push({ key: 'drawn', value: r.drawn, top: put(h.lost, h.drawn) });
  if (r.won) labels.push({ key: 'won', value: r.won, top: put(h.lost + h.drawn, h.won) });
  return { heights: h, labels };
}
