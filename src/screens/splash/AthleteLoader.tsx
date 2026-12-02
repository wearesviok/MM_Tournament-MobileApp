import { memo, useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { clamp01, progress, SPLASH_COLORS, T } from './timeline';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/* ------------------------------------------------------------------ */
/* Stick-figure poses. Each sport has frame A and B; the figure swings */
/* A → B → A once per sport, then crossfades to the next sport.        */
/* Coordinates are in a 100×100 box.                                   */
/* ------------------------------------------------------------------ */

// Joint order: head, neck, hip, lElbow, lHand, rElbow, rHand, lKnee, lFoot, rKnee, rFoot, propTip, ball
type Frame = readonly number[]; // flat [x,y] × 13
const J = 13;

// prop kinds: 0 none, 1 bat (line from rHand to tip), 2 racket (line + head ring), 3 water
const SPORTS: readonly { a: Frame; b: Frame; prop: 0 | 1 | 2 | 3; ball: boolean }[] = [
  // cricket: backlift → drive
  {
    a: [46, 20, 47, 29, 50, 53, 53, 37, 58, 25, 60, 35, 59, 26, 44, 68, 40, 85, 57, 68, 62, 85, 70, 9, 88, 60],
    b: [44, 21, 46, 30, 50, 54, 44, 41, 40, 51, 47, 43, 41, 50, 44, 68, 38, 85, 58, 68, 64, 85, 26, 66, 52, 60],
    prop: 1,
    ball: true,
  },
  // football: wind-up → strike
  {
    a: [48, 18, 48, 27, 50, 51, 40, 37, 33, 45, 58, 35, 66, 29, 46, 67, 44, 85, 58, 64, 67, 75, 0, 0, 69, 83],
    b: [50, 18, 50, 27, 50, 51, 40, 33, 31, 29, 58, 39, 63, 49, 47, 67, 45, 85, 60, 62, 76, 60, 0, 0, 86, 68],
    prop: 0,
    ball: true,
  },
  // basketball: dribble up → down
  {
    a: [50, 19, 50, 28, 50, 53, 42, 39, 38, 49, 58, 39, 65, 50, 44, 69, 41, 86, 56, 69, 60, 86, 0, 0, 67, 58],
    b: [50, 21, 50, 30, 50, 56, 42, 41, 38, 51, 58, 42, 65, 56, 44, 71, 41, 86, 56, 71, 60, 86, 0, 0, 67, 83],
    prop: 0,
    ball: true,
  },
  // badminton: reach → smash
  {
    a: [50, 21, 50, 30, 50, 54, 43, 23, 39, 14, 58, 25, 62, 31, 45, 70, 42, 86, 56, 69, 61, 86, 66, 13, 74, 6],
    b: [50, 22, 50, 31, 50, 55, 42, 38, 39, 46, 57, 31, 62, 40, 45, 70, 42, 86, 56, 69, 61, 86, 74, 32, 84, 34],
    prop: 2,
    ball: true,
  },
  // swimming (freestyle, facing left): stroke ↔ stroke
  {
    a: [22, 52, 29, 54, 58, 56, 34, 45, 20, 47, 43, 62, 55, 64, 70, 55, 83, 52, 70, 58, 83, 62, 0, 0, 0, 0],
    b: [22, 53, 29, 55, 58, 56, 43, 62, 55, 64, 34, 45, 20, 47, 70, 57, 83, 61, 70, 56, 83, 52, 0, 0, 0, 0],
    prop: 3,
    ball: false,
  },
];

const FLAT_A = SPORTS.flatMap((s) => s.a);
const FLAT_B = SPORTS.flatMap((s) => s.b);
const PROPS = SPORTS.map((s) => s.prop);
const BALLS = SPORTS.map((s) => (s.ball ? 1 : 0));
const N = SPORTS.length;
const SEGMENT_MS = 900;
const FADE_MS = 140;
const WATER = 'M8 70 Q16 66 24 70 T40 70 T56 70 T72 70 T88 70';

function joint(i: number, k: number, f: number, sport: number) {
  'worklet';
  const base = sport * J * 2 + k * 2;
  const ax = FLAT_A[base]!;
  const ay = FLAT_A[base + 1]!;
  const bx = FLAT_B[base]!;
  const by = FLAT_B[base + 1]!;
  return i === 0 ? ax + (bx - ax) * f : ay + (by - ay) * f;
}

/** Shared phase info for the current loop time. */
function phase(loop: number, still: boolean) {
  'worklet';
  if (still) return { sport: 0, f: 0, alpha: 1 };
  const total = N * SEGMENT_MS;
  const local = loop % total;
  const sport = Math.floor(local / SEGMENT_MS) % N;
  const p = (local - sport * SEGMENT_MS) / SEGMENT_MS;
  const f = 0.5 - 0.5 * Math.cos(p * Math.PI * 2); // A → B → A
  const edge = Math.min(local - sport * SEGMENT_MS, (sport + 1) * SEGMENT_MS - local);
  return { sport, f, alpha: clamp01(edge / FADE_MS) };
}

type Props = {
  size: number;
  /** Splash clock, for fade-in and the "streak lands on ring" flash. */
  t: SharedValue<number>;
  /** Reduce Motion: static first pose, no spinner. */
  still: boolean;
};

/**
 * Lime ring loader with an all-lime stick-figure athlete inside, looping
 * cricket → football → basketball → badminton → swimming.
 */
export const AthleteLoader = memo(function AthleteLoader({ size, t, still }: Props) {
  const loop = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    // Long linear clock; `phase()` wraps it. 10 min before it would restart.
    loop.value = withRepeat(withTiming(600_000, { duration: 600_000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(loop);
  }, [still, loop]);

  const R = 46; // ring radius in the 100-box
  const circ = 2 * Math.PI * R;
  const arc = circ * 0.22;

  const ringTrack = useAnimatedProps(() => {
    const land = progress(t.value, T.ringLand.start, T.ringLand.end);
    const flash = still ? 0 : Math.sin(land * Math.PI); // 0 → 1 → 0
    return { strokeOpacity: 0.28 + 0.72 * flash, strokeWidth: 3 + 1.5 * flash };
  });
  const spinner = useAnimatedProps(() => ({
    strokeDashoffset: still ? circ * 0.25 : -((loop.value / 1400) % 1) * circ + circ * 0.25,
  }));

  const body = useAnimatedProps(() => {
    const { sport, f, alpha } = phase(loop.value, still);
    const x = (k: number) => joint(0, k, f, sport);
    const y = (k: number) => joint(1, k, f, sport);
    const d =
      `M${x(1)} ${y(1)}L${x(2)} ${y(2)}` +
      `M${x(1)} ${y(1)}L${x(3)} ${y(3)}L${x(4)} ${y(4)}` +
      `M${x(1)} ${y(1)}L${x(5)} ${y(5)}L${x(6)} ${y(6)}` +
      `M${x(2)} ${y(2)}L${x(7)} ${y(7)}L${x(8)} ${y(8)}` +
      `M${x(2)} ${y(2)}L${x(9)} ${y(9)}L${x(10)} ${y(10)}`;
    return { d, strokeOpacity: alpha };
  });
  const head = useAnimatedProps(() => {
    const { sport, f, alpha } = phase(loop.value, still);
    return { cx: joint(0, 0, f, sport), cy: joint(1, 0, f, sport), fillOpacity: alpha };
  });
  const prop = useAnimatedProps(() => {
    const { sport, f, alpha } = phase(loop.value, still);
    const kind = PROPS[sport]!;
    if (kind === 0) return { d: 'M0 0', strokeOpacity: 0, strokeWidth: 0 };
    if (kind === 3) return { d: WATER, strokeOpacity: alpha * 0.8, strokeWidth: 3 };
    // bat (thick) / racket shaft (thin) from right hand to tip
    const d = `M${joint(0, 6, f, sport)} ${joint(1, 6, f, sport)}L${joint(0, 11, f, sport)} ${joint(1, 11, f, sport)}`;
    return { d, strokeOpacity: alpha, strokeWidth: kind === 1 ? 6 : 2.5 };
  });
  const racketHead = useAnimatedProps(() => {
    const { sport, f, alpha } = phase(loop.value, still);
    const on = PROPS[sport] === 2;
    return { cx: joint(0, 11, f, sport), cy: joint(1, 11, f, sport), strokeOpacity: on ? alpha : 0 };
  });
  const ball = useAnimatedProps(() => {
    const { sport, f, alpha } = phase(loop.value, still);
    const on = BALLS[sport] === 1;
    return {
      cx: joint(0, 12, f, sport),
      cy: joint(1, 12, f, sport),
      r: PROPS[sport] === 2 ? 2.5 : 4,
      fillOpacity: on ? alpha : 0,
    };
  });

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <AnimatedCircle cx={50} cy={50} r={R} fill="none" stroke={SPLASH_COLORS.lime} animatedProps={ringTrack} />
      <AnimatedCircle
        cx={50}
        cy={50}
        r={R}
        fill="none"
        stroke={SPLASH_COLORS.lime}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeDasharray={`${arc} ${circ}`}
        animatedProps={spinner}
      />
      {/* athlete, scaled into the ring */}
      <G transform="translate(22 20) scale(0.56)">
        <AnimatedPath fill="none" stroke={SPLASH_COLORS.lime} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" animatedProps={body} />
        <AnimatedPath fill="none" stroke={SPLASH_COLORS.lime} strokeLinecap="round" animatedProps={prop} />
        <AnimatedCircle r={6} fill={SPLASH_COLORS.lime} animatedProps={head} />
        <AnimatedCircle r={6} fill="none" stroke={SPLASH_COLORS.lime} strokeWidth={2.5} animatedProps={racketHead} />
        <AnimatedCircle fill={SPLASH_COLORS.lime} animatedProps={ball} />
      </G>
    </Svg>
  );
});
