import { historyBucket, type HistoryBucket, type TeamStatus } from './challengeLifecycle';
import { allMyTeamChallenges, groundById, type ChallengeCategory, type TeamChallengeRow } from './teamChallenges';

const KIND: Record<ChallengeCategory, HistoryKind> = { team: 'Team', player: 'Player', open: 'Open', fitness: 'Fitness' };

/**
 * Profile → Challenge history: every challenge of every type and status, including the ones the
 * player removed (read-only). DESIGN PHASE: every category comes from the challenge mock store.
 * TODO(api): GET /me/challenges?type&status&cursor (newest first).
 */
export type HistoryKind = 'Team' | 'Player' | 'Open' | 'Fitness';
export type HistoryItem = {
  id: string;
  kind: HistoryKind;
  /** "vs Edappally Eagles", "10k steps a day · 7 days"… */
  title: string;
  crest: { id: string; name: string; initials: string };
  sport: string;
  date: string; // yyyy-mm-dd (match / start day)
  time: string;
  place: string;
  status: TeamStatus;
  /** History filter: Upcoming · Completed · Withdrawn (incl. removed by you, declined) · Cancelled · Expired · Forfeit. */
  bucket: HistoryBucket;
  /** Team challenges: the full row (pill + details per status). */
  row?: TeamChallengeRow;
  /** Withdrawn: who and when. */
  withdrawnBy?: string;
  withdrawnAt?: number;
  /** When it was sent or created: history is newest first and grouped by this month. */
  at: number;
  isSample?: boolean;
};

/** Everything (all of the player's teams + other types), newest first. */
export async function challengeHistory(): Promise<HistoryItem[]> {
  const rows = await allMyTeamChallenges();
  const items: HistoryItem[] = rows.map((r) => ({
    id: r.id,
    kind: KIND[r.category],
    title: r.title ?? `vs ${r.opponent.name}`,
    crest: { id: r.opponent.id, name: r.opponent.name, initials: r.opponent.initials },
    sport: r.sport,
    date: r.date,
    time: r.time,
    place: r.place ?? groundById(r.groundId).name,
    status: r.status,
    bucket: historyBucket(r.status),
    row: r,
    withdrawnBy: r.withdrawnBy === 'you' ? 'you' : r.withdrawnBy ? r.opponent.short : undefined,
    withdrawnAt: r.withdrawnAt,
    at: r.createdAt,
  }));
  return items.sort((a, b) => b.at - a.at);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Month sections ("December 2026"), keeping the newest-first order. */
export function byMonth(items: HistoryItem[]): { title: string; data: HistoryItem[] }[] {
  const out: { title: string; data: HistoryItem[] }[] = [];
  for (const it of items) {
    const d = new Date(it.at);
    const title = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    const last = out[out.length - 1];
    if (last?.title === title) last.data.push(it);
    else out.push({ title, data: [it] });
  }
  return out;
}
