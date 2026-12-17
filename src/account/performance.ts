import { counts, parseDay, reportFor, type AccountRecord, type DayKey, type PlayerMatch, type Report } from './report';

/**
 * My Performance: everything is worked out from the same verified results as the main page (report.ts), so the numbers
 * always agree. Only figures the app really records are returned: a missing one is left out, never shown as zero.
 */

/** The record of one sport ('all' = every sport). */
export const recordFor = (rec: AccountRecord, sport: string | 'all'): AccountRecord =>
  sport === 'all' ? rec : { ...rec, matches: rec.matches.filter((m) => m.sport === sport), upcoming: rec.upcoming.filter((m) => m.sport === sport) };

export const performanceReport = (rec: AccountRecord, sport: string | 'all', today: DayKey): Report => reportFor(recordFor(rec, sport), today, today);

export type TrendMonth = { key: string; year: number; month: number; played: number; won: number };
/** Won and played for each of the last `n` calendar months, oldest first, this month last. */
export function monthlyTrend(rec: AccountRecord, today: DayKey, n = 6): TrendMonth[] {
  const t = parseDay(today);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(t.getFullYear(), t.getMonth() - (n - 1 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const ms = rec.matches.filter((m) => counts(m) && m.date <= today && m.date.startsWith(key));
    return { key, year: d.getFullYear(), month: d.getMonth(), played: ms.length, won: ms.filter((m) => m.outcome === 'won').length };
  });
}

/** Verified matches in the order they were played. */
export const inOrder = (rec: AccountRecord): PlayerMatch[] =>
  rec.matches.filter(counts).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')) || a.id.localeCompare(b.id));

/** Wins in a row: the best run ever and the one still going. A draw or a loss ends a run. */
export function winStreaks(rec: AccountRecord) {
  let best = 0;
  let current = 0;
  for (const m of inOrder(rec)) {
    current = m.outcome === 'won' ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return { best, current };
}

// ---------- scores ----------
const GAME_SPORTS = new Set(['badminton', 'pickleball', 'volleyball', 'tennis', 'table-tennis']);
export const gameWord = (sport: string): 'sets' | 'games' => (sport === 'volleyball' || sport === 'tennis' ? 'sets' : 'games');
/** Both sides' numbers for each part of a score: "21–17, 21–19" → [[21, 17], [21, 19]]; "142/6 – 118 all out" → [[142, 118]]. */
export function scoreParts(score: string | undefined): [number, number][] {
  if (!score) return [];
  return score
    .split(',')
    .map((p) => /(\d+)(?:\/\d+)?(?:\s*all out)?\s*[–—-]\s*(\d+)/.exec(p))
    .filter((x): x is RegExpExecArray => !!x)
    .map((x) => [Number(x[1]), Number(x[2])]);
}
/** Games (or sets) won and lost, and the points when the score has them. Null when the score can't be read. */
export function gamesOf(score: string | undefined): { won: number; lost: number; points: number | null } | null {
  const parts = scoreParts(score);
  if (!parts.length) return null;
  // A single small pair is the match result in games ("2–0"); anything else is points game by game.
  if (parts.length === 1 && Math.max(...parts[0]!) <= 7) return { won: parts[0]![0], lost: parts[0]![1], points: null };
  return {
    won: parts.filter(([a, b]) => a > b).length,
    lost: parts.filter(([a, b]) => a < b).length,
    points: parts.reduce((n, [a]) => n + a, 0),
  };
}

export type StatKey =
  | 'gamesWon'
  | 'gamesLost'
  | 'setsWon'
  | 'setsLost'
  | 'points'
  | 'goalsFor'
  | 'goalsAgainst'
  | 'cleanSheets'
  | 'runs'
  | 'highest'
  | 'potm'
  | 'bestStreak'
  | 'currentStreak'
  | 'bestResult';
export type Stat = { key: StatKey; value: string };

/** The statistics grid for one sport (or all). Team figures (goals, runs) are the team's: the app has no per-player ones. */
export function sportStats(rec: AccountRecord, sport: string | 'all'): Stat[] {
  const r = recordFor(rec, sport);
  const ms = inOrder(r);
  if (!ms.length) return [];
  const out: Stat[] = [];
  const add = (key: StatKey, v: number | string) => out.push({ key, value: typeof v === 'number' ? v.toLocaleString('en-IN') : v });
  if (GAME_SPORTS.has(sport)) {
    const games = ms.map((m) => ({ m, g: gamesOf(m.score) })).filter((x): x is { m: PlayerMatch; g: NonNullable<ReturnType<typeof gamesOf>> } => !!x.g);
    if (games.length) {
      const sets = gameWord(sport) === 'sets';
      add(sets ? 'setsWon' : 'gamesWon', games.reduce((n, x) => n + x.g.won, 0));
      add(sets ? 'setsLost' : 'gamesLost', games.reduce((n, x) => n + x.g.lost, 0));
      const withPoints = games.filter((x) => x.g.points !== null);
      // Only when every match has them: part of the total would be misleading.
      if (withPoints.length === games.length) add('points', withPoints.reduce((n, x) => n + x.g.points!, 0));
    }
    const best = games.filter((x) => x.m.outcome === 'won').sort((a, b) => b.g.won - b.g.lost - (a.g.won - a.g.lost) || b.g.won - a.g.won)[0];
    if (best) add('bestResult', `${best.g.won}–${best.g.lost}`);
  } else if (sport === 'football' || sport === 'cricket') {
    const parts = ms.map((m) => scoreParts(m.score)[0]).filter((p): p is [number, number] => !!p);
    if (parts.length) {
      const us = parts.map(([a]) => a);
      if (sport === 'football') {
        add('goalsFor', us.reduce((a, b) => a + b, 0));
        add('goalsAgainst', parts.reduce((n, [, b]) => n + b, 0));
        add('cleanSheets', parts.filter(([, b]) => b === 0).length);
      } else {
        add('runs', us.reduce((a, b) => a + b, 0));
        add('highest', Math.max(...us));
      }
    }
  }
  const streak = winStreaks(r);
  add('potm', ms.filter((m) => m.playerOfMatch).length);
  add('bestStreak', streak.best);
  add('currentStreak', streak.current);
  return out;
}
