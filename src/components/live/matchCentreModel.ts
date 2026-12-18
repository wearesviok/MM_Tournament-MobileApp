import type { LineupEntry, Match, MatchEvent } from '@/data';
import type { LiveCardModel, LiveSide } from './liveCardModel';

type Side = 'home' | 'away';

/** Cricket / goals / games won by each side, or null before the start. */
export function totals(m: Match): [number, number] | null {
  const sc = m.score;
  if (sc.kind === 'cricket') return sc.home && sc.away ? [sc.home.runs, sc.away.runs] : null;
  if (sc.kind === 'goals') return [sc.home, sc.away];
  const won = (a: number[], b: number[]) => a.filter((p, i) => p > (b[i] ?? 0)).length;
  return sc.home.length ? [won(sc.home, sc.away), won(sc.away, sc.home)] : null;
}

/** The winning side of a finished match; undefined for a draw. */
export function winnerOf(m: Match): Side | undefined {
  const t = m.status === 'completed' ? totals(m) : null;
  return !t || t[0] === t[1] ? undefined : t[0] > t[1] ? 'home' : 'away';
}

/** A scoreboard row plus the side it belongs to (line-ups follow the same order). */
export type BoardSide = LiveSide & { side: Side };

/** The two rows, top first: batting side in a chase, the winner once finished, else home then away. */
export function boardSides(m: Match, card: LiveCardModel, homeName: string): [BoardSide, BoardSide] {
  const win = winnerOf(m);
  const rows = card.teams.map<BoardSide>((t) => {
    const side: Side = t.name === homeName ? 'home' : 'away';
    // "(20)" on the small card; there is room for "20 ov" here.
    const sub = t.sub?.replace(/^\((.+)\)$/, '$1 ov');
    return { ...t, side, sub, active: t.active || win === side, status: win === side ? 'winner' : t.status };
  });
  return (win && rows[1]!.side === win ? [rows[1], rows[0]] : rows) as [BoardSide, BoardSide];
}

/** The strip under the score: a small label and the one line that matters now. */
export function situationOf(m: Match, card: LiveCardModel): { label: string; text: string } | null {
  if (card.status === 'finished') return m.result ? { label: 'Result', text: m.result } : null;
  if (card.status === 'upcoming') return { label: 'Starts', text: m.statusText.replace(/^Starts\s+/i, '') };
  const need = card.chase && card.situation?.match(/^Need (\d+) off (\d+) balls$/);
  if (need) return { label: 'Need to win', text: `${need[1]} run${need[1] === '1' ? '' : 's'} from ${need[2]} ball${need[2] === '1' ? '' : 's'}` };
  if (m.score.kind === 'goals') {
    const diff = Math.abs(m.score.home - m.score.away);
    const lead = card.teams.find((t) => t.active);
    return { label: m.live?.keyStatus ?? 'Live', text: lead ? `${lead.name} lead by ${diff}` : 'Scores level' };
  }
  if (card.singleRow) return card.projected ? { label: '1st innings', text: card.projected } : card.situation ? { label: '1st innings', text: card.situation } : null;
  return card.situation ? { label: m.live?.keyStatus ?? 'Live', text: card.situation } : null;
}

export type Moment = {
  id: string;
  time: string;
  icon: 'four' | 'six' | 'wicket' | 'goal' | 'yellow' | 'red' | 'sub' | 'point' | 'note';
  /** Bold start of the line: "FOUR!", "GOAL! Aaron J.", "Yellow card". */
  lead: string;
  rest: string;
  side?: Side;
  /** Score right after a goal: "2–1". */
  scoreAfter?: string;
};

const iconOf = (e: MatchEvent): Moment['icon'] => {
  switch (e.type) {
    case 'boundary':
      return /^six/i.test(e.text) ? 'six' : 'four';
    case 'card':
      return /^red/i.test(e.text) ? 'red' : 'yellow';
    case 'wicket':
    case 'goal':
    case 'sub':
    case 'point':
      return e.type;
    default:
      return 'note';
  }
};

/** Key moments, newest first (the order the data comes in). */
export function momentsOf(m: Match): Moment[] {
  // Running score, only when every goal in the score has its own event: never show a guessed score.
  const after = new Map<string, string>();
  if (m.score.kind === 'goals') {
    const n = { home: 0, away: 0 };
    for (const e of [...m.events].reverse()) {
      if (e.type !== 'goal' || !e.side) continue;
      n[e.side] += 1;
      after.set(e.id, `${n.home}–${n.away}`);
    }
    if (n.home !== m.score.home || n.away !== m.score.away) after.clear();
  }
  return m.events.map((e) => {
    let lead = e.text.match(/^([A-Z]+!|(?:Yellow|Red) card)/)?.[0] ?? '';
    let rest = e.text.slice(lead.length).replace(/^:?\s*/, '');
    if (e.type === 'goal' && e.player && rest.startsWith(e.player)) {
      lead = `${lead} ${e.player}`.trim();
      rest = rest.slice(e.player.length).trim();
    }
    return { id: e.id, time: e.minute, icon: iconOf(e), lead, rest, side: e.side, scoreAfter: after.get(e.id) };
  });
}

/** "Updated 20 sec ago". */
export function updatedAgo(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 10) return 'Updated just now';
  if (s < 60) return `Updated ${s} sec ago`;
  const min = Math.floor(s / 60);
  if (min < 60) return `Updated ${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `Updated ${h} hr ago` : `Updated ${Math.floor(h / 24)} d ago`;
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();

export const roleOf = (p: LineupEntry) => p.role ?? (p.number !== undefined ? `No. ${p.number}` : '');

/** Message for the share sheet. */
export function shareText(m: Match, card: LiveCardModel, sides: [BoardSide, BoardSide]): string {
  const head = [card.tournamentName, m.stage].filter(Boolean).join(' · ');
  const s = situationOf(m, card);
  const line = (t: BoardSide) => [t.name, [t.games !== undefined ? `${t.games} ·` : '', t.score, t.sub ? `(${t.sub})` : ''].filter(Boolean).join(' ')].filter(Boolean).join(' ');
  const score = card.status === 'upcoming' ? `${sides[0].name} vs ${sides[1].name}` : sides.map(line).join('\n');
  const now = !s ? '' : card.status === 'finished' ? s.text : `${s.label}: ${s.text}`;
  return [head, score, now, 'Mera Maidaan'].filter(Boolean).join('\n');
}
