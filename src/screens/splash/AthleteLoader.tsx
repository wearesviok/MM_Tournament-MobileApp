import { memo, useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { A, BIKE, FLAT, J, LOOP_MS, POSE_LEN, STILL_POSE, STILL_SPORT, TRACKS, TRANSITION_MS } from './athletePoses';
import { progress, SPLASH_COLORS, T } from './timeline';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const N_SPORTS = TRACKS.length;
const BODY_STROKE = 5;
const HEAD_R = 5.5;
const NECK_GAP = 9 - HEAD_R; // neck line stops at the head circle

/* ------------------------- UI-thread sampling ------------------------- */

function ease(kind: number, x: number) {
  'worklet';
  if (kind === 1) return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; // in-out
  if (kind === 2) return x * x * x; // in: slow wind-up, snaps into the action
  if (kind === 3) return 1 - Math.pow(1 - x, 3); // out: follow-through
  return x;
}

/** Pose of sport `s` at normalised action time `p` (0..1). */
function sampleTrack(s: number, p: number): number[] {
  'worklet';
  const start = FLAT.frameStart[s]!;
  const count = FLAT.frameCount[s]!;
  let k = 0;
  while (k < count - 2 && p >= FLAT.times[start + k + 1]!) k++;
  const t0 = FLAT.times[start + k]!;
  const t1 = FLAT.times[start + k + 1]!;
  const u = ease(FLAT.eases[start + k + 1]!, Math.min(1, Math.max(0, (p - t0) / (t1 - t0))));
  const a = (start + k) * POSE_LEN;
  const b = a + POSE_LEN;
  const out: number[] = [];
  for (let i = 0; i < POSE_LEN; i++) out.push(FLAT.values[a + i]! + (FLAT.values[b + i]! - FLAT.values[a + i]!) * u);
  return out;
}

function edgeFrame(s: number, last: boolean): number[] {
  'worklet';
  const idx = FLAT.frameStart[s]! + (last ? FLAT.frameCount[s]! - 1 : 0);
  return FLAT.values.slice(idx * POSE_LEN, idx * POSE_LEN + POSE_LEN);
}

type Frame = {
  /** Body pose (joints + props of the active sport). */
  pose: number[];
  /** Current sport, next sport, transition progress (eased, -1 while in action). */
  s: number;
  n: number;
  q: number;
};

/** Where in the loop are we: an action, or the 350 ms morph to the next sport? */
function frameAt(ms: number, still: boolean): Frame {
  'worklet';
  if (still) return { pose: STILL_POSE, s: STILL_SPORT, n: STILL_SPORT, q: -1 };
  let m = ms % LOOP_MS;
  for (let s = 0; s < N_SPORTS; s++) {
    const n = (s + 1) % N_SPORTS;
    const d = FLAT.durs[s]!;
    if (m < d) return { pose: sampleTrack(s, m / d), s, n, q: -1 };
    m -= d;
    if (m < TRANSITION_MS) {
      const q = ease(1, m / TRANSITION_MS);
      const from = edgeFrame(s, true);
      const to = edgeFrame(n, false);
      const pose: number[] = [];
      for (let i = 0; i < POSE_LEN; i++) pose.push(from[i]! + (to[i]! - from[i]!) * q);
      return { pose, s, n, q };
    }
    m -= TRANSITION_MS;
  }
  return { pose: sampleTrack(0, 0), s: 0, n: 1, q: -1 };
}

/** Prop state for sport `k`: alpha, scale, and the pose its prop is drawn from. */
function propState(f: Frame, k: number) {
  'worklet';
  if (f.q < 0) return f.s === k ? { alpha: 1, scale: 1, v: f.pose } : { alpha: 0, scale: 1, v: f.pose };
  if (f.s === k) return { alpha: 1 - f.q, scale: 1 - 0.4 * f.q, v: edgeFrame(k, true) };
  if (f.n === k) return { alpha: f.q, scale: 0.6 + 0.4 * f.q, v: edgeFrame(k, false) };
  return { alpha: 0, scale: 1, v: f.pose };
}

const X = (v: number[], j: number) => {
  'worklet';
  return v[j * 2]!;
};
const Y = (v: number[], j: number) => {
  'worklet';
  return v[j * 2 + 1]!;
};

/* ------------------------------ component ----------------------------- */

type Props = {
  size: number;
  /** Splash clock, for the "streak lands on ring" flash. */
  t: SharedValue<number>;
  /** Reduce Motion: static pose, no spinner. */
  still: boolean;
};

/**
 * Lime ring loader with an all-lime stick-figure athlete inside:
 * cricket (bowling) → football (kick) → badminton (jump smash) → cycling → loop.
 * One derived frame per tick; every prop crossfades + scales between sports.
 */
export const AthleteLoader = memo(function AthleteLoader({ size, t, still }: Props) {
  const loop = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    loop.value = withRepeat(withTiming(600_000, { duration: 600_000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(loop);
  }, [still, loop]);

  const frame = useDerivedValue(() => frameAt(loop.value, still));

  const R = 46;
  const circ = 2 * Math.PI * R;
  const arc = circ * 0.22;

  const ringTrack = useAnimatedProps(() => {
    const land = progress(t.value, T.ringLand.start, T.ringLand.end);
    const flash = still ? 0 : Math.sin(land * Math.PI);
    return { strokeOpacity: 0.28 + 0.72 * flash, strokeWidth: 3 + 1.5 * flash };
  });
  const spinner = useAnimatedProps(() => ({
    strokeDashoffset: still ? circ * 0.25 : -((loop.value / 1400) % 1) * circ + circ * 0.25,
  }));

  /* body */
  const body = useAnimatedProps(() => {
    const v = frame.value.pose;
    const hx = X(v, J.head);
    const hy = Y(v, J.head);
    const sx = X(v, J.shoulders);
    const sy = Y(v, J.shoulders);
    const len = Math.hypot(hx - sx, hy - sy) || 1;
    const nx = sx + ((hx - sx) / len) * NECK_GAP;
    const ny = sy + ((hy - sy) / len) * NECK_GAP;
    const seg = (a: number, b: number, c: number) => `M${X(v, a)} ${Y(v, a)}L${X(v, b)} ${Y(v, b)}L${X(v, c)} ${Y(v, c)}`;
    const d =
      `M${nx} ${ny}L${sx} ${sy}L${X(v, J.hips)} ${Y(v, J.hips)}` +
      seg(J.shoulders, J.lElbow, J.lHand) +
      seg(J.shoulders, J.rElbow, J.rHand) +
      seg(J.hips, J.lKnee, J.lFoot) +
      seg(J.hips, J.rKnee, J.rFoot);
    return { d };
  });
  const head = useAnimatedProps(() => ({ cx: X(frame.value.pose, J.head), cy: Y(frame.value.pose, J.head) }));

  /* 0 · cricket ball */
  const cricketBall = useAnimatedProps(() => {
    const { alpha, scale, v } = propState(frame.value, 0);
    return { cx: X(v, J.p1), cy: Y(v, J.p1), r: 3.2 * scale, fillOpacity: alpha };
  });

  /* 1 · football + rolling seam */
  const football = useAnimatedProps(() => {
    const { alpha, scale, v } = propState(frame.value, 1);
    return { cx: X(v, J.p1), cy: Y(v, J.p1), r: 5 * scale, fillOpacity: alpha };
  });
  const footballSeam = useAnimatedProps(() => {
    const { alpha, scale, v } = propState(frame.value, 1);
    const cx = X(v, J.p1);
    const cy = Y(v, J.p1);
    const a = (v[A]! * Math.PI) / 180;
    const r = 3.2 * scale;
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    return { d: `M${cx - c} ${cy - s}L${cx + c} ${cy + s}M${cx - s * 0.6} ${cy + c * 0.6}L${cx + s * 0.6} ${cy - c * 0.6}`, strokeOpacity: alpha };
  });

  /* 2 · badminton racket + shuttle */
  const racket = useAnimatedProps(() => {
    const { alpha, scale, v } = propState(frame.value, 2);
    const hx = X(v, J.rHand);
    const hy = Y(v, J.rHand);
    const tx = hx + (X(v, J.p1) - hx) * scale;
    const ty = hy + (Y(v, J.p1) - hy) * scale;
    return { d: `M${hx} ${hy}L${tx} ${ty}`, strokeOpacity: alpha };
  });
  const racketHead = useAnimatedProps(() => {
    const { alpha, scale, v } = propState(frame.value, 2);
    const hx = X(v, J.rHand);
    const hy = Y(v, J.rHand);
    return { cx: hx + (X(v, J.p1) - hx) * scale, cy: hy + (Y(v, J.p1) - hy) * scale, r: 6 * scale, strokeOpacity: alpha };
  });
  const shuttle = useAnimatedProps(() => {
    const { alpha, scale, v } = propState(frame.value, 2);
    const px = X(v, J.p2);
    const py = Y(v, J.p2);
    const a = (v[A]! * Math.PI) / 180;
    const dx = Math.sin(a) * scale; // heading (cork leads)
    const dy = Math.cos(a) * scale;
    const cork = `M${px + dx * 2.5} ${py + dy * 2.5}`;
    const b1 = `L${px - dx * 5 - dy * 3.5} ${py - dy * 5 + dx * 3.5}`;
    const b2 = `L${px - dx * 5 + dy * 3.5} ${py - dy * 5 - dx * 3.5}Z`;
    return { d: cork + b1 + b2, fillOpacity: alpha };
  });

  /* 3 · bike (wheels spinning, cranks follow the feet) */
  const bike = useAnimatedProps(() => {
    const { alpha, scale, v } = propState(frame.value, 3);
    const cx = 53;
    const cy = 70;
    const P = (x: number, y: number) => `${cx + (x - cx) * scale} ${cy + (y - cy) * scale}`;
    const r = BIKE.wheelR * scale;
    const wheel = (h: [number, number]) => {
      const x = cx + (h[0] - cx) * scale;
      const y = cy + (h[1] - cy) * scale;
      const a = (v[A]! * Math.PI) / 180;
      const c = Math.cos(a) * r;
      const s = Math.sin(a) * r;
      return (
        `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0` +
        `M${x - c} ${y - s}L${x + c} ${y + s}M${x + s} ${y - c}L${x - s} ${y + c}`
      );
    };
    const [rx, ry] = BIKE.rear;
    const [fx, fy] = BIKE.front;
    const [kx, ky] = BIKE.crank;
    const [sx, sy] = BIKE.seat;
    const [tx, ty] = BIKE.head;
    const [bx, by] = BIKE.bars;
    const d =
      wheel(BIKE.rear) +
      wheel(BIKE.front) +
      `M${P(rx, ry)}L${P(kx, ky)}L${P(sx, sy)}Z` +
      `M${P(sx, sy)}L${P(tx, ty)}L${P(kx, ky)}` +
      `M${P(tx, ty)}L${P(fx, fy)}M${P(tx, ty)}L${P(bx, by)}` +
      `M${P(sx - 4, sy - 1.5)}L${P(sx + 3, sy - 1.5)}` +
      `M${P(X(v, J.lFoot), Y(v, J.lFoot))}L${P(X(v, J.rFoot), Y(v, J.rFoot))}`;
    return { d, strokeOpacity: alpha };
  });

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id="ringClip">
          <Circle cx={50} cy={50} r={43} />
        </ClipPath>
      </Defs>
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
      <G clipPath="url(#ringClip)">
        {/* 100-unit athlete space, centred in the ring */}
        <G transform="translate(19 18) scale(0.62)">
          <AnimatedPath fill="none" stroke={SPLASH_COLORS.lime} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" animatedProps={bike} />
          <AnimatedPath fill="none" stroke={SPLASH_COLORS.lime} strokeWidth={BODY_STROKE} strokeLinecap="round" strokeLinejoin="round" animatedProps={body} />
          <AnimatedCircle r={HEAD_R} fill={SPLASH_COLORS.lime} animatedProps={head} />
          <AnimatedCircle fill={SPLASH_COLORS.lime} animatedProps={cricketBall} />
          <AnimatedCircle fill={SPLASH_COLORS.lime} animatedProps={football} />
          <AnimatedPath fill="none" stroke={SPLASH_COLORS.navy} strokeWidth={1.4} strokeLinecap="round" animatedProps={footballSeam} />
          <AnimatedPath fill="none" stroke={SPLASH_COLORS.lime} strokeWidth={2.2} strokeLinecap="round" animatedProps={racket} />
          <AnimatedCircle fill="none" stroke={SPLASH_COLORS.lime} strokeWidth={2} animatedProps={racketHead} />
          <AnimatedPath fill={SPLASH_COLORS.lime} animatedProps={shuttle} />
        </G>
      </G>
    </Svg>
  );
});
