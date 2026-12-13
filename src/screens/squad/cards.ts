import { AVAILABILITY_LABEL, ROLE_LABEL, sportLabel, type Availability } from '@/config/squad';
import { sportTiers } from '@/squad/tiers';
import type { PlayerSportStats, SquadCard as SquadCardData, SquadMember } from '@/squad/types';
import { card, type CardBadge } from './SquadCard';

/** Gold / silver / bronze / grey badges for a player's sports, in tier order (max 3). */
export const playerBadges = (sports: PlayerSportStats[]): CardBadge[] => sportTiers(sports).map((t) => ({ sport: t.sport, tier: t.tier }));
/** A squad has one sport, so one lime badge and no tier. */
export const squadBadges = (s: { sport: string }): CardBadge[] => [{ sport: s.sport, tier: 'lime' }];

export const availabilityStatus = (a: Availability) => ({ text: AVAILABILITY_LABEL[a], color: a === 'not_available' ? card.grey : card.green });

export function squadStatus(s: Pick<SquadCardData, 'members' | 'maxMembers' | 'slots' | 'lookingForPlayers'>) {
  if (s.slots === 0) return { text: `Full · ${s.members}/${s.maxMembers}`, color: card.grey };
  if (s.lookingForPlayers) return { text: `Looking for players · ${s.members}/${s.maxMembers}`, color: card.green };
  return { text: `${s.members}/${s.maxMembers} members`, color: card.muted };
}

/** A member row: wins and points in the squad's sport; status from verified matches in that sport. */
export function memberLine(m: SquadMember, squadSport: string) {
  const st = m.sports.find((x) => x.sport === squadSport);
  return {
    sub: `${ROLE_LABEL[m.role]} · ${m.position ?? 'Any position'}`,
    status: st && st.matches > 0 ? { text: `${st.matches} verified ${sportLabel(squadSport)} match${st.matches === 1 ? '' : 'es'}`, color: card.green } : { text: 'New player', color: card.muted },
    wins: st?.wins ?? 0,
    points: st?.points ?? 0,
  };
}

/** Leaders first (captain, else admin), then vice captains, then players; joined order inside each. */
export function membersCaptainFirst(list: SquadMember[]) {
  const lead = list.find((m) => m.role === 'captain') ?? list.find((m) => m.role === 'admin');
  const order = { captain: 0, admin: 1, vice_captain: 2, player: 3 } as const;
  return [...list].sort((a, b) => (a === lead ? -1 : b === lead ? 1 : order[a.role] - order[b.role] || a.joinedAt.localeCompare(b.joinedAt)));
}
