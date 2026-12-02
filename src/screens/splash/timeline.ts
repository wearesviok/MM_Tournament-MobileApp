/**
 * "The floodlights switch on": splash timeline, in ms.
 * One linear clock `t` (0 → TOTAL) drives every element on the UI thread.
 */
export const T = {
  // 1. boundary streaks: halfway-line ends → top/bottom centre
  boundary: { start: 0, end: 1200 },
  // 2. penalty boxes flash
  flash: { start: 1200, peak: 1320, low: 1650, end: 2100 },
  // 3. halfway-line streaks: touchlines → centre circle
  halfway: { start: 1275, end: 1950 },
  // 4. centre-circle streak (ease-in-out), lands on the loader ring
  circle: { start: 1950, end: 2850 },
  status: { start: 1950, end: 2250 },
  // 5. logo pulse
  pulse: { start: 2250, mid: 2475, end: 2700 },
  // logo glides from the native-splash position; tagline/loader fade in
  intro: { logoEnd: 500, taglineStart: 200, taglineEnd: 700, loaderStart: 300, loaderEnd: 800 },
  ringLand: { start: 2700, end: 2850 },
  /** 6. trails fade out over this long after each phase. */
  trailFade: 600,
  TOTAL: 2850,
  /** Hold the final frame (athlete looping) up to this long in total, then continue anyway. */
  MAX_HOLD: 5000,
  REDUCED_MOTION_HOLD: 3500,
  EXIT_FADE: 300,
} as const;

/** Streak length as a fraction of its path. */
export const STREAK_FRACTION = 0.18;

export const SPLASH_COLORS = {
  navy: '#071B49',
  lime: '#D7FF00',
  core: '#E9FF66',
  line: 'rgba(255,255,255,0.05)',
} as const;

/* ---- worklet helpers ---- */

export function clamp01(x: number) {
  'worklet';
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function progress(t: number, start: number, end: number) {
  'worklet';
  return clamp01((t - start) / (end - start));
}

export function easeInOutCubic(x: number) {
  'worklet';
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(x: number) {
  'worklet';
  return 1 - Math.pow(1 - x, 3);
}

export function easeInQuad(x: number) {
  'worklet';
  return x * x;
}
