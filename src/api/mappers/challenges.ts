import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import type { Challenge, ChallengeStatus } from '@/services/challenges.model';

/** A challenge as the backend sends it: status and level are plain strings. */
export type ApiChallenge = Omit<Challenge, 'status' | 'level'> & { status: string; level: string };

const PASS: readonly ChallengeStatus[] = ['open', 'pending', 'upcoming', 'completed'];
const isLevel = (l: string): l is SkillLevel => SKILL_LEVELS.some((x) => x.id === l);

/**
 * Backend challenge → app challenge. `disputed` shows as an upcoming match with `resultState: 'disputed'`;
 * declined, cancelled, expired and unknown statuses are not shown (null).
 */
export function challengeFromApi(c: ApiChallenge): Challenge | null {
  const s = c.status.trim().toLowerCase().replace(/_/g, '-');
  const level: SkillLevel = isLevel(c.level) ? c.level : 'intermediate';
  if (s === 'disputed') return { ...c, level, status: 'upcoming', resultState: 'disputed' };
  if (!(PASS as readonly string[]).includes(s)) return null;
  return { ...c, level, status: s as ChallengeStatus };
}

/** Maps a list and drops the rows the app does not show. */
export const challengesFromApi = (list: ApiChallenge[]): Challenge[] =>
  list.map(challengeFromApi).filter((c): c is Challenge => c !== null);
