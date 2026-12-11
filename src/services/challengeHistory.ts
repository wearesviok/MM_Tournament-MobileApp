import { historyBucket, type HistoryBucket, type TeamStatus } from './challengeLifecycle';
import { allMyTeamChallenges, groundById, type TeamChallengeRow } from './teamChallenges';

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
      status: 'pending',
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
      status: 'pending',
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
      status: 'completed',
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
      status: 'withdrawn',
      withdrawnBy: 'Anjali S.',
      withdrawnAt: ago(14),
      at: ago(16),
    },
    {
      id: 'h-p3',
      kind: 'Player',
      title: 'vs Vishnu R.',
      crest: { id: 'p-vishnu', name: 'Vishnu R.', initials: 'VR' },
      sport: 'badminton',
      date: iso(4),
      time: '18:00',
      place: 'Shuttle Hub',
      status: 'accepted',
      at: ago(1.2),
    },
    {
      id: 'h-o2',
      kind: 'Open',
      title: '5-a-side, anyone?',
      crest: { id: 'open', name: 'Open challenge', initials: 'OP' },
      sport: 'football',
      date: iso(2),
      time: '19:00',
      place: 'Maidaan Turf',
      status: 'accepted',
      at: ago(2.5),
    },
    {
      id: 'h-f2',
      kind: 'Fitness',
      title: '5 km run · 3 days',
      crest: { id: 'p-rahul', name: 'Rahul M.', initials: 'RM' },
      sport: 'fitness',
      date: iso(1),
      time: '06:00',
      place: 'With Rahul M.',
      status: 'accepted',
      at: ago(0.8),
    },
  ] satisfies Omit<HistoryItem, 'isSample' | 'bucket'>[]
).map((x) => ({ ...x, bucket: historyBucket(x.status), isSample: true }));

/** Player / Open / Fitness challenges (DEV samples until the API exists), newest first. TODO(api). */
export async function otherChallenges(): Promise<HistoryItem[]> {
  return SAMPLE ? [...OTHER].sort((a, b) => b.at - a.at) : [];
}

/** Everything (all of the player's teams + other types), newest first. */
export async function challengeHistory(): Promise<HistoryItem[]> {
  const rows = await allMyTeamChallenges();
  const teamItems: HistoryItem[] = rows.map((r) => ({
    id: r.id,
    kind: 'Team',
    title: `vs ${r.opponent.name}`,
    crest: { id: r.opponent.id, name: r.opponent.name, initials: r.opponent.initials },
    sport: r.sport,
    date: r.date,
    time: r.time,
    place: groundById(r.groundId).name,
    status: r.status,
    bucket: historyBucket(r.status),
    row: r,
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
