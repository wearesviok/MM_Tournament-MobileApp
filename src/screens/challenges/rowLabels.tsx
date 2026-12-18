import { router } from 'expo-router';
import { showStatus } from '@/services/challengeBrowse';
import type { TeamChallengeRow } from '@/services/teamChallenges';
import { ShowPill } from './ChallengeHistoryScreen';
import { titleOf } from './Direction';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { scoreText, shortDate } from './TeamChallengeList';
import { TypeBadge } from './TypeBadge';
import { Pill, Row } from './ui';
import { ch } from '@/theme';

/** "Badminton · Singles · Sat 19 Dec · 7:00 AM"; fitness: "Solo · 7 days · Day 3 of 7". */
export function describeRow(r: TeamChallengeRow): string {
  if (r.category === 'fitness') return [r.place, r.status === 'live' || r.status === 'completed' ? r.progress : `from ${shortDate(r.date, true)}`].filter(Boolean).join(' · ');
  return [sportName(r.sport), r.category === 'team' ? undefined : r.format, shortDate(r.date, true), r.status === 'completed' ? undefined : fmtTime(r.time)].filter(Boolean).join(' · ');
}
/** `/challenge/[id]` opens the right page for every type. */
export const openChallenge = (id: string) => router.push({ pathname: '/challenge/[id]', params: { id } });
export const TypeDot = ({ type }: { type: TeamChallengeRow['category'] }) => <TypeBadge type={type} ring={40} icon={20} stroke={2} color={ch.neon} fill={ch.navy} />;

function StatusOf({ r, today }: { r: TeamChallengeRow; today: string }) {
  if (r.needsConfirm) return <Pill label={r.needsConfirm === 'us' ? 'Confirm' : 'To confirm'} tone="wait" />;
  if (r.label) return <Pill label={r.label} tone={r.label === 'Active' ? 'lime' : r.label === 'Joined' || r.label === 'Won' ? 'ok' : r.label === 'Add result' ? 'bad' : r.status === 'completed' || r.status === 'withdrawn' ? 'plain' : 'info'} />;
  const show = showStatus(r, today);
  if (r.score && r.outcome) return <Pill label={`${r.outcome === 'won' ? 'Won' : r.outcome === 'lost' ? 'Lost' : 'Draw'} ${scoreText(r)}`} tone={r.outcome === 'won' ? 'ok' : r.outcome === 'lost' ? 'bad' : 'plain'} />;
  return <ShowPill s={show} />;
}
export function ChallengeRow({ r, today, on }: { r: TeamChallengeRow; today: string; on?: boolean }) {
  return <Row on={on} left={<TypeDot type={r.category} />} title={titleOf(r)} sub={describeRow(r)} right={<StatusOf r={r} today={today} />} onPress={() => openChallenge(r.id)} />;
}
