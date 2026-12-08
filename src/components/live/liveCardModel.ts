import { data, groundById, tournamentById, type Match, type Team } from '@/data';

/** One side of a live card: crest + name + score on a single row. */
export type LiveSide = {
  name: string;
  short: string;
  /** Crest colour (kit colour). Crest shows `short` when there is no logo. */
  color: string;
  logoUrl?: string;
  /** Main score text: "142/4", "2", "14". Empty when not started. */
  score: string;
  /** Racket sports: games won, shown small before the points ("1 · 14"). */
  games?: number;
  /** Small line under the name, e.g. "17.3 ov" / "(20)". */
  sub?: string;
  /** Lime status word after `sub`: "batting" / "serving". */
  status?: string;
  /** Batting / serving / leading side: full white, lime score. */
  active: boolean;
};

export type RecentEvent = { kind: 'ball'; value: string } | { kind: 'goal'; side?: 'home' | 'away' } | { kind: 'card'; red: boolean };

/** What the live card shows. Mirrors the spec's data model; built from a Match by `toLiveCardModel`. */
export type LiveCardModel = {
  id: string;
  sport: Match['sport'];
  status: 'live' | 'upcoming' | 'finished';
  tournamentName: string;
  stage?: string;
  venue?: string;
  /** Badge text after "LIVE · ": "17.3 OV", "67'", "G2". For upcoming: "Starts 6:30 PM". */
  clock?: string;
  teams: [LiveSide, LiveSide];
  /** Cricket chase only. */
  chase?: { runs: number; target: number };
  /** Cricket first innings only: "Projected 172" (and only the batting row is shown). */
  projected?: string;
  /** Cricket first innings: show the batting side only. */
  singleRow?: boolean;
  /** Right side of the situation strip (lime). */
  situation?: string;
  /** Left side of the sub-header: "CRR 8.11 · RRR 10.8". */
  rates?: string;
  recentEvents: RecentEvent[];
  /** Screen-reader sentence for the whole card. */
  a11y: string;
};

type Side = 'home' | 'away';
const other = (s: Side): Side => (s === 'home' ? 'away' : 'home');
const oversLabel = (overs: string) => (overs.endsWith('.0') ? overs.slice(0, -2) : overs);
const ballsOf = (overs: string) => {
  const [o, b] = overs.split('.').map(Number);
  return (o || 0) * 6 + (b || 0);
};
const minuteOf = (s?: string) => parseInt(s ?? '', 10) || 0;
/** Points needed to win a game: badminton 21, pickleball 11, everything else 25 (volleyball). */
const gamePoints = (sport: Match['sport']) => (sport === 'badminton' ? 21 : sport === 'pickleball' ? 11 : 25);

function side(team: Team, extra: Partial<LiveSide> & { score: string }): LiveSide {
  return { name: team.name, short: team.shortName.slice(0, 3).toUpperCase(), color: team.color, active: false, ...extra };
}

/**
 * How close a live match is to its finish, 0 (just started) … 1 (last ball / point).
 * The carousel shows the closest finishes first.
 */
export function finishProgress(m: Match): number {
  const sc = m.score;
  if (sc.kind === 'cricket') {
    const max = (sc.maxOvers ?? 20) * 6;
    const second = !!sc.home && !!sc.away;
    const inn = second ? sc.away! : (sc.home ?? sc.away);
    const done = inn ? Math.min(1, ballsOf(inn.overs) / max) : 0;
    return second ? 0.5 + done / 2 : done / 2;
  }
  if (sc.kind === 'goals') return Math.min(1, minuteOf(m.live?.clock) / 90);
  // Racket sports, best of 3: games won so far + progress in the current game.
  const pts = gamePoints(m.sport);
  const cur = Math.max(sc.home.at(-1) ?? 0, sc.away.at(-1) ?? 0);
  const played = Math.max(0, Math.max(sc.home.length, sc.away.length) - 1);
  return Math.min(1, (played + Math.min(1, cur / pts)) / 3);
}

/** Live matches ordered closest-finish first (ties: most recently updated). */
export const byClosestFinish = (a: Match, b: Match) => finishProgress(b) - finishProgress(a) || b.lastUpdated.localeCompare(a.lastUpdated);

export function toLiveCardModel(m: Match): LiveCardModel {
  const home = data.getTeam(m.homeTeamId);
  const away = data.getTeam(m.awayTeamId);
  const tr = m.tournamentId ? tournamentById(m.tournamentId) : undefined;
  const base = {
    id: m.id,
    sport: m.sport,
    status: m.status === 'live' ? ('live' as const) : m.status === 'scheduled' ? ('upcoming' as const) : ('finished' as const),
    tournamentName: tr?.shortName ?? tr?.name ?? '',
    stage: m.stage,
    venue: groundById(m.groundId)?.name,
  };
  const head = base.status === 'live' ? 'Live' : base.status === 'upcoming' ? 'Upcoming' : 'Result';

  if (base.status === 'upcoming') {
    return {
      ...base,
      clock: m.statusText,
      teams: [side(home, { score: '' }), side(away, { score: '' })],
      recentEvents: [],
      a11y: `${head}, ${base.tournamentName}, ${home.name} versus ${away.name}, ${m.statusText}.`,
    };
  }

  const sc = m.score;
  const live = m.live;
  const finished = base.status === 'finished';

  if (sc.kind === 'cricket') {
    const bat: Side = live?.activeSide ?? (sc.away ? 'away' : 'home');
    const inn = sc[bat];
    const otherInn = sc[other(bat)];
    const maxOvers = sc.maxOvers ?? 20;
    const target = sc.target ?? (otherInn ? otherInn.runs + 1 : undefined);
    const chasing = !!otherInn && !!target && !finished;
    const balls = inn ? ballsOf(inn.overs) : 0;
    const crr = inn && balls ? (inn.runs / (balls / 6)).toFixed(2) : undefined;
    const need = chasing && inn ? Math.max(0, target! - inn.runs) : undefined;
    const left = maxOvers * 6 - balls;
    const rrr = need !== undefined && left > 0 ? ((need / left) * 6).toFixed(1) : undefined;
    const mk = (s: Side, t: Team): LiveSide => {
      const i = sc[s];
      const active = !finished && s === bat;
      return side(t, {
        score: i ? `${i.runs}/${i.wickets}` : '',
        sub: i ? (active ? `${oversLabel(i.overs)} ov` : `(${oversLabel(i.overs)})`) : undefined,
        status: active ? 'batting' : undefined,
        active,
      });
    };
    const rows = [mk('home', home), mk('away', away)];
    // Batting side on top.
    const teams = (bat === 'away' && !finished ? [rows[1], rows[0]] : rows) as [LiveSide, LiveSide];
    const batTeam = bat === 'home' ? home : away;
    const situation = finished ? m.result : chasing && need !== undefined ? `Need ${need} off ${left} balls` : live?.keyStatus;
    const projected = !chasing && !finished && inn && balls ? `Projected ${Math.round((inn.runs / balls) * maxOvers * 6)}` : undefined;
    return {
      ...base,
      clock: finished ? 'Result' : inn ? `${oversLabel(inn.overs)} OV` : undefined,
      // 1st innings: only the batting side is shown.
      teams: chasing || finished ? teams : ([rows[bat === 'home' ? 0 : 1], rows[bat === 'home' ? 1 : 0]] as [LiveSide, LiveSide]),
      chase: chasing && inn ? { runs: inn.runs, target: target! } : undefined,
      projected,
      singleRow: !chasing && !finished,
      situation,
      rates: finished ? undefined : [crr && `CRR ${crr}`, rrr && `RRR ${rrr}`].filter(Boolean).join(' · ') || undefined,
      recentEvents: finished ? [] : (live?.thisOver ?? []).slice(-6).map((value) => ({ kind: 'ball' as const, value })),
      a11y: finished
        ? `${head}, ${base.tournamentName}, ${m.result ?? ''}.`
        : `${head}, ${base.tournamentName}, ${batTeam.name} ${inn ? `${inn.runs} for ${inn.wickets}` : 'yet to bat'}${chasing ? ` chasing ${target}` : ''}${situation ? `, ${situation.replace(/^Need/, 'need')}` : ''}.`,
    };
  }

  if (sc.kind === 'goals') {
    const lead: Side | undefined = sc.home === sc.away ? undefined : sc.home > sc.away ? 'home' : 'away';
    const events = [...m.events]
      .filter((e) => e.type === 'goal' || e.type === 'card')
      .sort((a, b) => minuteOf(b.minute) - minuteOf(a.minute))
      .slice(0, 5)
      .reverse()
      .map<RecentEvent>((e) => (e.type === 'goal' ? { kind: 'goal', side: e.side } : { kind: 'card', red: /red/i.test(e.text) }));
    const pct = live?.statPercentHome;
    return {
      ...base,
      clock: finished ? 'FT' : live?.clock,
      teams: [side(home, { score: String(sc.home), active: lead === 'home' }), side(away, { score: String(sc.away), active: lead === 'away' })],
      situation: finished ? m.result : live?.keyStatus,
      rates: !finished && pct !== undefined ? `Possession ${pct}–${100 - pct}` : undefined,
      recentEvents: finished ? [] : events,
      a11y: finished
        ? `${head}, ${base.tournamentName}, ${m.result ?? `${home.name} ${sc.home}, ${away.name} ${sc.away}`}.`
        : `${head}, ${base.tournamentName}, ${home.name} ${sc.home}, ${away.name} ${sc.away}${live?.clock ? `, ${live.clock.replace("'", ' minutes')}` : ''}${live?.keyStatus ? `, ${live.keyStatus}` : ''}.`,
    };
  }

  // Racket sports / volleyball: games won + current game points; lime dot = server.
  const n = Math.max(sc.home.length, sc.away.length);
  const won = (s: Side) => sc[s].slice(0, finished ? n : -1).filter((p, i) => p > (sc[other(s)][i] ?? 0)).length;
  const serve: Side | undefined = finished ? undefined : live?.activeSide;
  const hp = sc.home.at(-1) ?? 0;
  const ap = sc.away.at(-1) ?? 0;
  const pts = gamePoints(m.sport);
  const leader: Side | undefined = hp === ap ? undefined : hp > ap ? 'home' : 'away';
  const onPoint = !finished && leader && Math.max(hp, ap) >= pts - 1;
  const situation = finished ? m.result : onPoint ? (won(leader!) >= 1 ? 'Match point' : 'Game point') : (live?.secondaryStatus ?? live?.keyStatus);
  const prev = sc.home.slice(0, -1).map((h, i) => `G${i + 1} ${h}–${sc.away[i] ?? 0}`);
  const mk = (s: Side, t: Team): LiveSide =>
    side(t, {
      score: finished ? String(won(s)) : String(sc[s].at(-1) ?? 0),
      games: finished ? undefined : won(s),
      status: serve === s ? 'serving' : undefined,
      active: finished ? won(s) > won(other(s)) : serve === s,
    });
  const unit = m.sport === 'volleyball' ? 'Set' : 'G';
  return {
    ...base,
    clock: finished ? 'Result' : unit === 'Set' ? `Set ${n}` : `G${n}`,
    teams: [mk('home', home), mk('away', away)],
    situation,
    rates: finished || !prev.length ? undefined : prev.join(' · '),
    recentEvents: [],
    a11y: finished
      ? `${head}, ${base.tournamentName}, ${m.result ?? ''}.`
      : `${head}, ${base.tournamentName}, game ${n}, ${home.name} ${hp}, ${away.name} ${ap}${situation ? `, ${situation}` : ''}.`,
  };
}
