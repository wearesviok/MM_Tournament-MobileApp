import type { PlayerCard, PlayerQuery } from '@/squad/types';
import { opponentsOf, type Opponent } from './challengeBrowse';
import { squads } from './squads';
import { allMyTeamChallenges } from './teamChallenges';

/**
 * Players to challenge: the Squad service's player search (name or MM ID; it already hides private profiles,
 * blocked players and under-18s from adults they aren't connected to) plus the verified mark.
 * TODO(api): the player list does not return `verified` yet; these sample ids stand in during development.
 */
const SAMPLE_VERIFIED = new Set(__DEV__ ? ['MM_204876', 'MM_310003', 'MM_310011', 'MM_310012', 'MM_310013', 'MM_310005', 'MM_310006', 'MM_310009', 'MM_660392', 'MM_310001', 'MM_310014', 'MM_905113', 'MM_310018'] : []);
export const isVerifiedPlayer = (id: string) => SAMPLE_VERIFIED.has(id);
export type ChallengePlayer = { id: string; name: string; initials: string; avatar?: PlayerCard['avatar']; verified: boolean; sport?: string; position?: string; skill?: PlayerCard['sport']['skill']; city?: string };

const toPlayer = (p: PlayerCard): ChallengePlayer => ({
  id: p.id,
  name: p.name,
  initials: p.initials,
  avatar: p.avatar,
  verified: isVerifiedPlayer(p.id),
  sport: p.sport.sport,
  position: p.sport.position,
  skill: p.sport.skill,
  city: p.location.city,
});

export async function findPlayers(q: PlayerQuery, meId?: string): Promise<{ items: ChallengePlayer[]; total: number; next: number | null }> {
  const r = await squads.listPlayers(q);
  const items = r.items.filter((p) => p.id !== meId).map(toPlayer);
  return { items, total: Math.max(0, r.total - (r.items.length - items.length)), next: r.nextPage };
}
/** Friends first, then anyone matching, for picking people (fitness invitations, a doubles partner). */
export async function findPeople(q: string, sports: string[], meId?: string): Promise<ChallengePlayer[]> {
  const by = new Map<string, ChallengePlayer>();
  if (!q.trim()) {
    const f = await squads.listFriends().catch(() => null);
    for (const p of f?.friends ?? []) by.set(p.id, toPlayer(p));
  }
  const lists = await Promise.all(sports.map((sport) => findPlayers({ sport, q: q.trim() || undefined, page: 1, pageSize: 12 }, meId).catch(() => ({ items: [] as ChallengePlayer[] }))));
  for (const p of lists.flatMap((l) => l.items)) if (!by.has(p.id)) by.set(p.id, p);
  by.delete(meId ?? '');
  return [...by.values()].slice(0, 20);
}
/** Finished player matches, latest first. */
export const recentOpponents = async (): Promise<Opponent[]> => opponentsOf(await allMyTeamChallenges(), 'player', 'recent');
