import { bucketOf, groundById, myTeamChallenges, myTeamFor, type TeamBucket } from './teamChallenges';

/**
 * Profile → Challenge history: every challenge of every type and status, including the ones the
 * player removed (read-only). DESIGN PHASE: team challenges come from the team-challenge mock;
 * Player / Open / Fitness are DEV-only samples until the API exists.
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
  bucket: TeamBucket;
  /** Removed / withdrawn: who and when ("Removed by you · 9 Dec"). */
  withdrawnBy?: string;
  withdrawnAt?: number;
  /** When it was sent or created: history is newest first and grouped by this month. */
  at: number;
  isSample?: boolean;
};

const DAY = 86400000;
const SAMPLE = __DEV__;
const iso = (days: number) => {
  const d = new Date(Date.now() + days * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ago = (days: number) => Date.now() - days * DAY;

/** Sample non-team challenges (DEV only). */
const OTHER: HistoryItem[] = (
  [
    {
      id: 'h-p1',
      kind: 'Player',
      title: 'vs Rahul M.',
      crest: { id: 'p-rahul', name: 'Rahul M.', initials: 'RM' },
      sport: 'badminton',
      date: iso(2),
      time: '06:30',
      place: 'Shuttle Hub',
      bucket: 'pending',
      at: ago(0.4),
    },
    {
      id: 'h-o1',
      kind: 'Open',
      title: 'Sunday T10 friendly',
      crest: { id: 'open', name: 'Open challenge', initials: 'OP' },
      sport: 'cricket',
      date: iso(9),
      time: '07:00',
      place: 'Maidaan Turf',
      bucket: 'pending',
      at: ago(3),
    },
    {
      id: 'h-f1',
      kind: 'Fitness',
      title: '10k steps a day · 7 days',
      crest: { id: 'p-anjali', name: 'Anjali S.', initials: 'AS' },
      sport: 'fitness',
      date: iso(-5),
      time: '06:00',
      place: 'With Anjali S.',
      bucket: 'accepted',
      at: ago(6),
    },
    {
      id: 'h-p2',
      kind: 'Player',
      title: 'vs Anjali S.',
      crest: { id: 'p-anjali', name: 'Anjali S.', initials: 'AS' },
      sport: 'pickleball',
      date: iso(-12),
      time: '18:00',
      place: 'Edappally Box Arena',
      bucket: 'withdrawn',
      withdrawnBy: 'Anjali S.',
      withdrawnAt: ago(14),
      at: ago(16),
    },
  ] satisfies Omit<HistoryItem, 'isSample'>[]
).map((x) => ({ ...x, isSample: true }));

/** Everything, newest first. `sport` picks the player's team (one per sport). */
export async function challengeHistory(sport: string): Promise<HistoryItem[]> {
  const team = await myTeamFor(sport);
  const { rows } = team ? await myTeamChallenges(team.id) : { rows: [] };
  const teamItems: HistoryItem[] = rows.map((r) => ({
    id: r.id,
    kind: 'Team',
    title: `vs ${r.opponent.name}`,
    crest: { id: r.opponent.id, name: r.opponent.name, initials: r.opponent.initials },
    sport: r.sport,
    date: r.date,
    time: r.time,
    place: groundById(r.groundId).name,
    bucket: bucketOf(r),
    withdrawnBy: r.withdrawnBy === 'you' ? 'you' : r.withdrawnBy ? r.opponent.short : undefined,
    withdrawnAt: r.withdrawnAt,
    at: r.createdAt,
  }));
  return [...teamItems, ...(SAMPLE ? OTHER : [])].sort((a, b) => b.at - a.at);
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
