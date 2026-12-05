/** 4-pt spacing scale. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 56,
} as const;

/** Horizontal page gutter. */
export const gutter = spacing.xl;

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

/** Minimum touch target (WCAG / platform HIG). */
export const touch = { min: 44 } as const;

/**
 * Soft, navy-tinted shadows. RN's cross-platform `boxShadow` (New Architecture)
 * renders identically on iOS, Android and web.
 */
export const shadow = {
  none: undefined,
  card: '0px 6px 18px rgba(7, 27, 73, 0.08), 0px 1px 3px rgba(7, 27, 73, 0.06)',
  raised: '0px 12px 32px rgba(7, 27, 73, 0.14), 0px 2px 6px rgba(7, 27, 73, 0.08)',
  sheet: '0px -8px 32px rgba(7, 27, 73, 0.18)',
  limeGlow: '0px 6px 20px rgba(215, 255, 0, 0.35)',
  /** Cards that "project" off the page: tight contact shadow + mid + wide soft shadow. */
  projected: '0px 1px 2px rgba(7, 27, 73, 0.22), 0px 8px 16px rgba(7, 27, 73, 0.20), 0px 22px 40px rgba(7, 27, 73, 0.26)',
} as const;

export const motion = {
  fast: 150,
  base: 220,
  slow: 320,
  splashFadeOut: 300,
} as const;

export const z = { header: 10, sheet: 50, toast: 60, splash: 100 } as const;
