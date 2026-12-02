import type { TextStyle } from 'react-native';

/** Font family names as registered with expo-font (see src/theme/fonts.ts). */
export const fontFamily = {
  display: 'BarlowCondensed_700Bold',
  displayItalic: 'BarlowCondensed_700Bold_Italic',
  displayHeavyItalic: 'BarlowCondensed_800ExtraBold_Italic',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemiBold: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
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
  tab: { fontFamily: fontFamily.bodySemiBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
} as const satisfies Record<string, Variant>;

export type TypographyVariant = keyof typeof typography;
