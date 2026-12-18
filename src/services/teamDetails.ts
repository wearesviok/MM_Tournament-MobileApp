import type { MatchHistoryItem, SquadMember } from '@/squad/types';
import { squads } from './squads';
import { allMyTeamChallenges, rankedTeam, type RankedTeamRow, type TeamChallengeRow } from './teamChallenges';
import type { LatLng } from './tournaments';

/** Everything the team page shows. Lists are empty when nothing is known, and the page then leaves that part out. */
export type TeamDetails = {
  team: RankedTeamRow;
  /** The squad with the same name, when there is one. */
  squadId?: string;
  players: SquadMember[];
  /** Newest first, at most five, from verified results. */
  last: MatchHistoryItem[];
  /** My team's finished matches against them, newest first. */
  meetings: TeamChallengeRow[];
};

export const LETTER = { won: 'W', lost: 'L', draw: 'D' } as const;

/** A squad's latest matches from its players' histories: each match once, newest first. */
export function lastMatches(histories: MatchHistoryItem[][], squadName: string, sport: string, n = 5): MatchHistoryItem[] {
  const by = new Map<string, MatchHistoryItem>();
  for (const h of histories.flat()) if (h.squadName === squadName && h.sport === sport) by.set(h.id, h);
  return [...by.values()].sort((a, b) => b.playedAt.localeCompare(a.playedAt)).slice(0, n);
}
export const meetingsWith = (rows: TeamChallengeRow[], teamId: string) =>
  rows.filter((r) => r.category === 'team' && r.opponent.id === teamId && r.status === 'completed' && !!r.outcome).sort((a, b) => b.date.localeCompare(a.date));
/** "You won 2 · They won 1", with drawn matches only when there are some. */
export function meetingLine(rows: Pick<TeamChallengeRow, 'outcome'>[]) {
  const n = (o: TeamChallengeRow['outcome']) => rows.filter((r) => r.outcome === o).length;
  return [`You won ${n('won')}`, `They won ${n('lost')}`, n('draw') > 0 && `Drawn ${n('draw')}`].filter(Boolean).join(' · ');
}

async function squadOf(team: RankedTeamRow) {
  const hit = (await squads.listSquads({ sport: team.sport, q: team.name })).items.find((s) => s.name === team.name);
  return hit ? squads.getSquad(hit.id) : null;
}
export async function getTeamDetails(id: string, centre?: LatLng): Promise<TeamDetails | null> {
  const team = await rankedTeam(id, centre);
  if (!team) return null;
  // Players and past matches are extras: the page still opens without them.
  const [squad, rows] = await Promise.all([squadOf(team).catch(() => null), team.mine ? [] : allMyTeamChallenges().catch(() => [])]);
  const players = squad?.memberList ?? [];
  const histories = await Promise.all(players.slice(0, 3).map((p) => squads.getPlayer(p.id).then((x) => x.history, () => [])));
  return { team, squadId: squad?.id, players, last: lastMatches(histories, team.name, team.sport), meetings: meetingsWith(rows, id) };
}
