import { SQUAD_LIMITS, type BadgeTier } from '@/config/squad';

/** What the tier rule needs from one of a player's sports. */
export type TierInput = { sport: string; recentMatches90d: number; wins: number; lastMatchAt: string | null };
export type PlayerTier = Exclude<BadgeTier, 'lime'>;
export type Tiered<T extends TierInput> = T & { tier: PlayerTier };

const PODIUM: PlayerTier[] = ['gold', 'silver', 'bronze'];
const time = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0);

/**
 * A player's sports ranked by verified matches in the last 90 days, most played first: 1st gold, 2nd silver,
 * 3rd bronze. Ties: more total wins in that sport, then the most recent match, then the order given.
 * A sport with 0 matches in the window is grey and goes after the played ones.
 * Worked out from the data every time (never stored), so tiers move as people play.
 */
export function sportTiers<T extends TierInput>(sports: readonly T[]): Tiered<T>[] {
  const ordered = sports
    .map((s, i) => ({ s, i }))
    .sort((a, b) => {
      const pa = a.s.recentMatches90d > 0 ? 1 : 0;
      const pb = b.s.recentMatches90d > 0 ? 1 : 0;
      return pb - pa || b.s.recentMatches90d - a.s.recentMatches90d || b.s.wins - a.s.wins || time(b.s.lastMatchAt) - time(a.s.lastMatchAt) || a.i - b.i;
    })
    .slice(0, SQUAD_LIMITS.maxSportsPerPlayer);
  let podium = 0;
  return ordered.map(({ s }) => ({ ...s, tier: s.recentMatches90d > 0 ? PODIUM[podium++]! : 'grey' }));
}

/** "Cricket gold, Badminton silver, Football bronze" (screen readers). Grey reads as "new". */
export const tiersSpoken = (tiers: { sport: string; tier: BadgeTier }[], label: (sport: string) => string) =>
  tiers.map((t) => `${label(t.sport)}${t.tier === 'lime' ? '' : t.tier === 'grey' ? ', new' : ` ${t.tier}`}`).join(', ');
