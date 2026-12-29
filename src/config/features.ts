/**
 * Parts of the app whose pages aren't built yet. Off = no way in is shown (the code and routes stay).
 * Turn one on when its page is ready.
 */
export const FEATURES: { highlights: boolean; clubs: boolean; rewards: boolean } = {
  /** Highlights button in the bottom bar. */
  highlights: true,
  /** "Find your sports community" on Home. */
  clubs: false,
  /** "Earn More Rewards" on Home (refer, shop, steps). Shown at the owner's request; its pages still say "coming soon". */
  rewards: true,
};
