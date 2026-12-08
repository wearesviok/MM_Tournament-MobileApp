import type { TextStyle } from 'react-native';

/** Font family names as registered with expo-font (see src/theme/fonts.ts). */
export const fontFamily = {
  display: 'BarlowCondensed_700Bold',
  displayItalic: 'BarlowCondensed_700Bold_Italic',
  displayHeavy: 'BarlowCondensed_800ExtraBold',
  displayBlack: 'BarlowCondensed_900Black',
  displayHeavyItalic: 'BarlowCondensed_800ExtraBold_Italic',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemiBold: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
  bodyHeavy: 'Barlow_800ExtraBold',
  bodyHeavyItalic: 'Barlow_800ExtraBold_Italic',
  bodyBlack: 'Barlow_900Black',
  bodyBlackItalic: 'Barlow_900Black_Italic',
} as const;

type Variant = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing' | 'textTransform'>;

/**
 * Type scale. Display styles (Barlow Condensed) for headings and scores;
 * Barlow for body. Sizes tuned for a 390–440pt wide phone.
 */
export const typography = {
  scoreXL: { fontFamily: fontFamily.displayItalic, fontSize: 56, lineHeight: 60, letterSpacing: 0 },
  scoreL: { fontFamily: fontFamily.displayItalic, fontSize: 36, lineHeight: 40, letterSpacing: 0 },
  scoreM: { fontFamily: fontFamily.displayItalic, fontSize: 24, lineHeight: 28, letterSpacing: 0 },

  displayL: { fontFamily: fontFamily.displayItalic, fontSize: 40, lineHeight: 44, letterSpacing: 0.2, textTransform: 'uppercase' },
  displayM: { fontFamily: fontFamily.displayItalic, fontSize: 32, lineHeight: 36, letterSpacing: 0.2, textTransform: 'uppercase' },
  h1: { fontFamily: fontFamily.display, fontSize: 28, lineHeight: 32, letterSpacing: 0.2 },
  title: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 28, letterSpacing: 0.2 },
  /* ---- Home v2 (mockup): wide heavy Barlow for headings, condensed Black for score digits ---- */
  v2Hello: { fontFamily: fontFamily.bodyHeavy, fontSize: 21, lineHeight: 25 },
  v2Headline: { fontFamily: fontFamily.bodyBlack, fontSize: 39, lineHeight: 40, textTransform: 'uppercase' },
  v2Section: { fontFamily: fontFamily.bodyHeavy, fontSize: 19, lineHeight: 24 },
  v2CardTitle: { fontFamily: fontFamily.bodyHeavy, fontSize: 16, lineHeight: 20 },
  actionTitle: { fontFamily: fontFamily.bodyBlack, fontSize: 23, lineHeight: 25 },
  liveTitle: { fontFamily: fontFamily.bodyHeavy, fontSize: 25, lineHeight: 30 },
  v2Digit: { fontFamily: fontFamily.displayBlack, fontSize: 28, lineHeight: 32 },
  v2Wicket: { fontFamily: fontFamily.displayBlack, fontSize: 22, lineHeight: 26 },
  v2Day: { fontFamily: fontFamily.displayBlack, fontSize: 26, lineHeight: 28 },
  v2Small: { fontFamily: fontFamily.body, fontSize: 12, lineHeight: 16 },
  v2SmallBold: { fontFamily: fontFamily.bodyBold, fontSize: 12, lineHeight: 16 },
  v2Body: { fontFamily: fontFamily.body, fontSize: 13, lineHeight: 18 },
  v2BodyBold: { fontFamily: fontFamily.bodyBold, fontSize: 14, lineHeight: 18 },
  v2Name: { fontFamily: fontFamily.bodyHeavy, fontSize: 15, lineHeight: 19 },
  v2Meta: { fontFamily: fontFamily.body, fontSize: 12.5, lineHeight: 17 },
  v2DockActive: { fontFamily: fontFamily.bodySemiBold, fontSize: 12, lineHeight: 16 },
  v2DockInitials: { fontFamily: fontFamily.bodyBold, fontSize: 14, lineHeight: 18 },
  /* ---- Home layout spec (390 pt base) ---- */
  heroDisplay: { fontFamily: fontFamily.displayHeavyItalic, fontSize: 40, lineHeight: 44, letterSpacing: -0.5, textTransform: 'uppercase' },
  sectionDisplay: { fontFamily: fontFamily.displayHeavyItalic, fontSize: 22, lineHeight: 26, letterSpacing: 0, textTransform: 'uppercase' },
  greeting: { fontFamily: fontFamily.display, fontSize: 22, lineHeight: 26 },
  sectionHeading: { fontFamily: fontFamily.display, fontSize: 19, lineHeight: 23 },
  liveScoreL: { fontFamily: fontFamily.displayHeavyItalic, fontSize: 34, lineHeight: 36 },
  microBold: { fontFamily: fontFamily.bodyBold, fontSize: 10, lineHeight: 13 },
  sampleTag: { fontFamily: fontFamily.bodySemiBold, fontSize: 9, lineHeight: 11 },
  cardHeading: { fontFamily: fontFamily.display, fontSize: 26, lineHeight: 28 },
  cardSubheading: { fontFamily: fontFamily.display, fontSize: 17, lineHeight: 20 },
  cardBody: { fontFamily: fontFamily.body, fontSize: 11, lineHeight: 15 },
  metaSmall: { fontFamily: fontFamily.body, fontSize: 12, lineHeight: 15 },
  metaLarge: { fontFamily: fontFamily.bodyBold, fontSize: 17, lineHeight: 21 },
  liveScore: { fontFamily: fontFamily.displayHeavyItalic, fontSize: 28, lineHeight: 32 },
  teamName: { fontFamily: fontFamily.bodyBold, fontSize: 15, lineHeight: 19 },
  tileLabel: { fontFamily: fontFamily.bodySemiBold, fontSize: 10, lineHeight: 13 },
  linkItalic: { fontFamily: fontFamily.displayHeavyItalic, fontSize: 12, lineHeight: 15, letterSpacing: 0.3 },
  /** Bold-italic uppercase section heading (Home). */
  sectionTitle: { fontFamily: fontFamily.displayItalic, fontSize: 22, lineHeight: 26, letterSpacing: 0.3, textTransform: 'uppercase' },
  h2: { fontFamily: fontFamily.display, fontSize: 22, lineHeight: 26, letterSpacing: 0.2 },
  h3: { fontFamily: fontFamily.display, fontSize: 18, lineHeight: 22, letterSpacing: 0.3 },
  overline: { fontFamily: fontFamily.bodyBold, fontSize: 11, lineHeight: 14, letterSpacing: 1.6, textTransform: 'uppercase' },

  bodyL: { fontFamily: fontFamily.body, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fontFamily.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.bodySemiBold, fontSize: 15, lineHeight: 22 },
  bodyS: { fontFamily: fontFamily.body, fontSize: 13, lineHeight: 18 },
  bodySStrong: { fontFamily: fontFamily.bodySemiBold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fontFamily.bodyMedium, fontSize: 12, lineHeight: 16 },
  button: { fontFamily: fontFamily.bodyBold, fontSize: 16, lineHeight: 20, letterSpacing: 0.2 },
  buttonS: { fontFamily: fontFamily.bodyBold, fontSize: 14, lineHeight: 18, letterSpacing: 0.2 },
  tab: { fontFamily: fontFamily.bodyBold, fontSize: 10, lineHeight: 13, letterSpacing: 0 },
} as const satisfies Record<string, Variant>;

export type TypographyVariant = keyof typeof typography;
