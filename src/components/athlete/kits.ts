import { palette } from '@/theme';

/**
 * Sport kits. A character's costume comes from the player's primary interest
 * (the first sport they picked). Sports without their own kit wear `training`.
 */
export type KitSport = 'football' | 'cricket' | 'badminton' | 'pickleball' | 'training';
/** The sport-specific move in the tap cycle. */
export type SportMove = 'juggle' | 'drive' | 'smash' | 'dink' | 'jump';
export type KitProp = 'football' | 'bat' | 'racket' | 'paddle' | null;

export type Kit = {
  sport: KitSport;
  /** Shown under the preview, e.g. "Football kit". */
  label: string;
  top: string;
  topShade: string;
  /** Collar, cuffs, sash/panels. */
  trim: string;
  /** Small second accent (crest centre, stripe). */
  accent: string;
  pattern: 'sash' | 'panel' | 'chest' | 'plain';
  collar: 'v' | 'polo' | 'crew';
  sleeve: 'short' | 'long';
  bottom: string;
  bottomShade: string;
  legs: 'shorts' | 'trousers';
  /** Side stripe on shorts / trousers. */
  stripe?: string;
  socks: string;
  sockBand?: string;
  socksHigh: boolean;
  shoes: string;
  sole: string;
  pads?: boolean;
  headwear?: { kind: 'cap' | 'visor' | 'headband'; color: string; shade: string; accent: string };
  prop: KitProp;
  move: SportMove;
};

const LIME = palette.lime500;
const LIME_SHADE = '#B4D600';
const NAVY = palette.navy900;
const WHITE = '#F7F8FB';
const WHITE_SHADE = '#D8DEEA';
const BLUE = palette.blue500;
const BLUE_SHADE = '#0052BA';

export const KITS: Record<KitSport, Kit> = {
  football: {
    sport: 'football',
    label: 'Football kit',
    top: LIME,
    topShade: LIME_SHADE,
    trim: NAVY,
    accent: LIME,
    pattern: 'sash',
    collar: 'v',
    sleeve: 'short',
    bottom: WHITE,
    bottomShade: WHITE_SHADE,
    legs: 'shorts',
    stripe: NAVY,
    socks: LIME,
    sockBand: NAVY,
    socksHigh: true,
    shoes: WHITE,
    sole: LIME,
    prop: 'football',
    move: 'juggle',
  },
  cricket: {
    sport: 'cricket',
    label: 'Cricket whites',
    top: WHITE,
    topShade: WHITE_SHADE,
    trim: NAVY,
    accent: LIME,
    pattern: 'chest',
    collar: 'polo',
    sleeve: 'short',
    bottom: WHITE,
    bottomShade: WHITE_SHADE,
    legs: 'trousers',
    socks: WHITE,
    socksHigh: false,
    shoes: WHITE,
    sole: NAVY,
    pads: true,
    headwear: { kind: 'cap', color: NAVY, shade: '#0E2A63', accent: LIME },
    prop: 'bat',
    move: 'drive',
  },
  badminton: {
    sport: 'badminton',
    label: 'Badminton kit',
    top: WHITE,
    topShade: WHITE_SHADE,
    trim: LIME,
    accent: BLUE,
    pattern: 'panel',
    collar: 'crew',
    sleeve: 'short',
    bottom: BLUE,
    bottomShade: BLUE_SHADE,
    legs: 'shorts',
    stripe: LIME,
    socks: WHITE,
    socksHigh: false,
    shoes: LIME,
    sole: NAVY,
    headwear: { kind: 'headband', color: LIME, shade: LIME_SHADE, accent: LIME },
    prop: 'racket',
    move: 'smash',
  },
  pickleball: {
    sport: 'pickleball',
    label: 'Pickleball kit',
    top: BLUE,
    topShade: BLUE_SHADE,
    trim: WHITE,
    accent: LIME,
    pattern: 'plain',
    collar: 'polo',
    sleeve: 'short',
    bottom: WHITE,
    bottomShade: WHITE_SHADE,
    legs: 'shorts',
    stripe: BLUE,
    socks: WHITE,
    socksHigh: false,
    shoes: WHITE,
    sole: BLUE,
    headwear: { kind: 'visor', color: LIME, shade: LIME_SHADE, accent: NAVY },
    prop: 'paddle',
    move: 'dink',
  },
  training: {
    sport: 'training',
    label: 'Training kit',
    top: LIME,
    topShade: LIME_SHADE,
    trim: NAVY,
    accent: LIME,
    pattern: 'chest',
    collar: 'crew',
    sleeve: 'short',
    bottom: BLUE,
    bottomShade: BLUE_SHADE,
    legs: 'trousers',
    stripe: WHITE,
    socks: WHITE,
    socksHigh: false,
    shoes: WHITE,
    sole: NAVY,
    prop: null,
    move: 'jump',
  },
};

const BY_SPORT: Record<string, KitSport> = {
  football: 'football',
  futsal: 'football',
  cricket: 'cricket',
  badminton: 'badminton',
  pickleball: 'pickleball',
};

/** Kit for a sport id from the catalog (unknown or missing → training kit). */
export function kitForSport(sportId: string | null | undefined): Kit {
  return KITS[(sportId && BY_SPORT[sportId]) || 'training'];
}
