import { sportConfig, type Scoring, type TieBreakKind } from './config';
import { addDays, daysBetween } from './rules';
import type { Entry, FormatInfo, Match, PointsTable, Schedule, TableRow, VenueSnapshot } from './types';

/**
 * Pure tournament-operations logic shared by the server and tests: fixtures, knockout progression and points tables.
 * Sport rules come from `SportConfig.scoring`; nothing here knows about a particular sport.
 */
export type NewMatch = Omit<Match, 'id' | 'tournamentId'>;

/** Circle-method round robin: rounds of pairings, each team plays every other once. */
export function roundRobin(ids: string[]): [string, string][][] {
  const list: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const n = list.length;
  const rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i]!;
      const b = list[n - 1 - i]!;
      if (a && b) pairs.push(r % 2 ? [b, a] : [a, b]);
    }
    rounds.push(pairs);
    list.splice(1, 0, list.pop()!);
  }
  return rounds;
}

export const nextPow2 = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(2, n)));
export const knockoutLabel = (teams: number) => (teams <= 2 ? 'Final' : teams === 4 ? 'Semi-final' : teams === 8 ? 'Quarter-final' : `Round of ${teams}`);

/** Group letters, snake-seeded so the strongest seeds are spread out. */
export function assignGroups(ids: string[], groups: number): Record<string, string> {
  const g = Math.max(1, Math.min(groups, Math.floor(ids.length / 2)));
  const out: Record<string, string> = {};
  ids.forEach((id, i) => {
    const row = Math.floor(i / g);
    const col = row % 2 ? g - 1 - (i % g) : i % g;
    out[id] = String.fromCharCode(65 + col);
  });
  return out;
}

type Slot = { date: string; time: string; venueId: string | null; venueName: string };
/** Spreads matches over the tournament days, across the venues, in 90-minute slots from 7 AM. */
export function slots(count: number, schedule: Schedule, venues: VenueSnapshot[], from = 0): Slot[] {
  const days = Math.max(1, daysBetween(schedule.startDate, schedule.endDate) + 1);
  const v = venues.length ? venues : [null];
  const perDay = Math.max(1, Math.ceil((count + from) / days));
  return Array.from({ length: count }, (_, j) => {
    const i = j + from;
    const day = Math.min(days - 1, Math.floor(i / perDay));
    const k = i % perDay;
    const venue = v[k % v.length];
    const minutes = 7 * 60 + Math.floor(k / v.length) * 90;
    return {
      date: addDays(schedule.startDate, day),
      time: `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
      venueId: venue?.venueId ?? null,
      venueName: venue?.name ?? '',
    };
  });
}

const blank = (p: Pick<NewMatch, 'stage' | 'group' | 'round' | 'roundLabel' | 'homeId' | 'awayId'>, slot: Slot): NewMatch => ({
  ...p,
  code: '',
  ...slot,
  status: 'scheduled',
  score: null,
  winnerId: null,
  confirmed: false,
  summary: '',
  referee: null,
  scorer: null,
  live: null,
});

/** First knockout round: seeds 1 v last, 2 v second-last… Byes go to the top seeds and are completed at once. */
export function knockoutRound(seeds: string[], round: number, schedule: Schedule, venues: VenueSnapshot[], slotFrom = 0): NewMatch[] {
  const size = nextPow2(seeds.length);
  const pairs = Array.from({ length: size / 2 }, (_, i) => [seeds[i] ?? null, seeds[size - 1 - i] ?? null] as const);
  const playable = pairs.filter(([a, b]) => a && b).length;
  const sl = slots(playable, schedule, venues, slotFrom);
  let k = 0;
  return pairs.map(([a, b]) => {
    if (a && b) return blank({ stage: 'knockout', group: null, round, roundLabel: knockoutLabel(size), homeId: a, awayId: b }, sl[k++]!);
    const winner = a ?? b;
    return {
      ...blank(
        { stage: 'knockout', group: null, round, roundLabel: knockoutLabel(size), homeId: winner, awayId: null },
        sl[0] ?? { date: schedule.startDate, time: '', venueId: null, venueName: '' },
      ),
      status: 'completed',
      winnerId: winner,
      confirmed: true,
      summary: 'Bye',
    };
  });
}

/** All fixtures for a format. Knockout rounds after the first are added as results come in (`nextKnockout`). */
export function generateFixtures(
  format: FormatInfo,
  schedule: Schedule,
  venues: VenueSnapshot[],
  entries: Pick<Entry, 'id'>[],
): { matches: NewMatch[]; groups: Record<string, string> } {
  const ids = entries.map((e) => e.id);
  if (format.type === 'knockout') return { matches: knockoutRound(ids, 1, schedule, venues), groups: {} };
  if (format.type === 'group_knockout') {
    const groups = assignGroups(ids, format.groups);
    const letters = [...new Set(Object.values(groups))].sort();
    const perGroup = letters.map((g) => roundRobin(ids.filter((id) => groups[id] === g)));
    const rounds = Math.max(...perGroup.map((r) => r.length));
    const flat: { g: string; r: number; p: [string, string] }[] = [];
    for (let r = 0; r < rounds; r++) letters.forEach((g, gi) => perGroup[gi]![r]?.forEach((p) => flat.push({ g, r, p })));
    // Leave room in the schedule for the knockout rounds at the end.
    const sl = slots(flat.length, { ...schedule, endDate: addDays(schedule.endDate, schedule.endDate > schedule.startDate ? -1 : 0) }, venues);
    return {
      matches: flat.map((x, i) => blank({ stage: 'group', group: x.g, round: x.r + 1, roundLabel: `Group ${x.g} · Round ${x.r + 1}`, homeId: x.p[0], awayId: x.p[1] }, sl[i]!)),
      groups,
    };
  }
  // League / round robin: every team plays every other, `rounds` times (home and away swap each time).
  const legs = Math.max(1, format.type === 'league' || format.type === 'round_robin' ? format.rounds || 1 : 1);
  const rr = roundRobin(ids);
  const flat: { r: number; p: [string, string] }[] = [];
  for (let leg = 0; leg < legs; leg++) rr.forEach((pairs, r) => pairs.forEach(([a, b]) => flat.push({ r: leg * rr.length + r, p: leg % 2 ? [b, a] : [a, b] })));
  const sl = slots(flat.length, schedule, venues);
  return {
    matches: flat.map((x, i) => blank({ stage: 'league', group: null, round: x.r + 1, roundLabel: `Round ${x.r + 1}`, homeId: x.p[0], awayId: x.p[1] }, sl[i]!)),
    groups: {},
  };
}

/** The next knockout round once every match of the current one is confirmed; or the first one after the group stage. */
export function nextKnockout(matches: Match[], table: PointsTable, schedule: Schedule, venues: VenueSnapshot[]): NewMatch[] {
  const ko = matches.filter((m) => m.stage === 'knockout');
  const open = (m: Match) => m.status !== 'cancelled' && !(m.status === 'completed' && m.confirmed);
  if (!ko.length) {
    const group = matches.filter((m) => m.stage === 'group');
    if (!group.length || group.some(open)) return [];
    const winners = table.map((g) => g.rows[0]?.entryId).filter((x): x is string => !!x);
    const runners = table.map((g) => g.rows[1]?.entryId).filter((x): x is string => !!x);
    const g = winners.length;
    const seeds: string[] = [];
    // A1 v B2, B1 v A2 … (seeds laid out so knockoutRound's 1-v-last pairing produces these games).
    const pairs = winners.map((w, i) => [w, runners[(i + 1) % g] ?? null] as const).filter(([, r]) => r);
    pairs.forEach(([w]) => seeds.push(w));
    [...pairs].reverse().forEach(([, r]) => seeds.push(r!));
    return knockoutRound(seeds, 1, { ...schedule, startDate: schedule.endDate }, venues, 0);
  }
  const last = Math.max(...ko.map((m) => m.round));
  const round = ko.filter((m) => m.round === last);
  if (round.length < 2 || round.some(open)) return [];
  const winners = round.map((m) => m.winnerId).filter((x): x is string => !!x);
  const sl = slots(winners.length / 2, { ...schedule, startDate: schedule.endDate }, venues);
  return Array.from({ length: Math.floor(winners.length / 2) }, (_, i) =>
    blank({ stage: 'knockout', group: null, round: last + 1, roundLabel: knockoutLabel(winners.length), homeId: winners[2 * i]!, awayId: winners[2 * i + 1]! }, sl[i]!),
  );
}

// ---------- points table ----------
/** Cricket overs (9.3 = 9 overs 3 balls) to balls. */
const balls = (overs: number) => Math.floor(overs) * 6 + Math.round((overs % 1) * 10);
type Acc = TableRow & { ballsFaced: number; ballsBowled: number };
const TIE_BREAKS: Record<TieBreakKind, (r: Acc) => number> = {
  nrr: (r) => (r.ballsFaced && r.ballsBowled ? (r.scored / r.ballsFaced - r.conceded / r.ballsBowled) * 6 : r.scored - r.conceded),
  difference: (r) => r.scored - r.conceded,
  ratio: (r) => (r.conceded ? r.scored / r.conceded : r.scored),
};

export function pointsTable(sport: string, entries: Pick<Entry, 'id' | 'name' | 'group'>[], matches: Match[]): PointsTable {
  const scoring: Scoring = sportConfig(sport)?.scoring ?? {
    win: 2,
    draw: 1,
    loss: 0,
    draws: true,
    unit: 'points',
    tieBreakKind: 'difference',
    tieBreakShort: 'Diff',
    overs: false,
  };
  const tableMatches = matches.filter((m) => m.stage !== 'knockout');
  if (!tableMatches.length) return [];
  const rows = new Map<string, Acc>(
    entries.map((e) => [
      e.id,
      { entryId: e.id, name: e.name, played: 0, won: 0, drawn: 0, lost: 0, points: 0, scored: 0, conceded: 0, tieBreak: 0, ballsFaced: 0, ballsBowled: 0 },
    ]),
  );
  for (const m of tableMatches) {
    if (m.status !== 'completed' || !m.confirmed || !m.score || !m.homeId || !m.awayId) continue;
    const h = rows.get(m.homeId);
    const a = rows.get(m.awayId);
    if (!h || !a) continue;
    h.played++;
    a.played++;
    h.scored += m.score.home;
    h.conceded += m.score.away;
    a.scored += m.score.away;
    a.conceded += m.score.home;
    if (scoring.overs) {
      const hb = balls(m.score.homeOvers ?? 0);
      const ab = balls(m.score.awayOvers ?? 0);
      h.ballsFaced += hb;
      h.ballsBowled += ab;
      a.ballsFaced += ab;
      a.ballsBowled += hb;
    }
    if (!m.winnerId) {
      h.drawn++;
      a.drawn++;
      h.points += scoring.draw;
      a.points += scoring.draw;
    } else {
      const [w, l] = m.winnerId === h.entryId ? [h, a] : [a, h];
      w.won++;
      l.lost++;
      w.points += scoring.win;
      l.points += scoring.loss;
    }
  }
  const groups = [...new Set(entries.map((e) => e.group ?? null))].sort((x, y) => String(x).localeCompare(String(y)));
  const useGroups = tableMatches.some((m) => m.stage === 'group');
  return (useGroups ? groups : [null]).map((g) => ({
    group: useGroups ? g : null,
    rows: [...rows.values()]
      .filter((r) => !useGroups || entries.find((e) => e.id === r.entryId)?.group === g)
      .map(({ ballsFaced, ballsBowled, ...r }) => ({ ...r, tieBreak: Math.round(TIE_BREAKS[scoring.tieBreakKind]({ ...r, ballsFaced, ballsBowled }) * 1000) / 1000 }))
      .sort((x, y) => y.points - x.points || y.tieBreak - x.tieBreak || y.won - x.won || x.name.localeCompare(y.name)),
  }));
}

/** Match codes M01, M02 … in date and time order. */
export const matchCode = (i: number) => `M${String(i + 1).padStart(2, '0')}`;
