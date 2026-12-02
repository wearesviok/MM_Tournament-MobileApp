/**
 * Stick-figure athlete for the splash loader: a skeleton of joints posed by
 * keyframes. Poses are AUTHORED with angles (forward kinematics, so bone
 * lengths stay true) and STORED as joint positions, which the loader
 * interpolates on the UI thread.
 *
 * Space: 100 × 100 box, ground at y ≈ 86, athlete faces right (+x).
 * Angle convention (degrees, absolute): 0 = down, 90 = forward (right),
 * 180 = up, -90 = backward (left).
 */

/* ---------------- pose vector layout ---------------- */
// 11 body joints (x, y), then prop points P1, P2, then one prop scalar A.
export const J = {
  head: 0,
  shoulders: 1,
  lElbow: 2,
  lHand: 3,
  rElbow: 4,
  rHand: 5,
  hips: 6,
  lKnee: 7,
  lFoot: 8,
  rKnee: 9,
  rFoot: 10,
  p1: 11,
  p2: 12,
} as const;
export const POSE_LEN = 13 * 2 + 1; // + A
export const A = 26; // prop scalar index (seam spin / shuttle heading / wheel angle)

export type Pose = number[];
/** Segment easing into a keyframe. */
export type Ease = 0 | 1 | 2 | 3; // 0 linear · 1 ease-in-out · 2 ease-in (anticipation) · 3 ease-out (follow-through)
export type Keyframe = { t: number; ease: Ease; v: Pose };
export type SportTrack = { name: 'cricket' | 'football' | 'badminton' | 'cycling'; dur: number; frames: Keyframe[] };

/* ---------------- skeleton ---------------- */
const LEN = { torso: 22, neck: 9, upperArm: 12, forearm: 11, thigh: 15, shin: 15 };
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (deg: number): [number, number] => [Math.sin(rad(deg)), Math.cos(rad(deg))];
const add = (p: [number, number], deg: number, len: number): [number, number] => {
  const [dx, dy] = dir(deg);
  return [p[0] + dx * len, p[1] + dy * len];
};

type Limb = [upper: number, lower: number];
type PropSpec = [number, number] | 'rHand' | 'p1' | { racket: number };
type Spec = {
  hips: [number, number];
  torso: number;
  head?: number;
  la: Limb;
  ra: Limb;
  ll: Limb;
  rl: Limb;
  p1?: PropSpec;
  p2?: PropSpec;
  a?: number;
};

/** Forward kinematics → joint positions. */
function fk(s: Spec): Pose {
  const sh = add(s.hips, s.torso, LEN.torso);
  const head = add(sh, s.head ?? s.torso, LEN.neck);
  const lE = add(sh, s.la[0], LEN.upperArm);
  const lH = add(lE, s.la[1], LEN.forearm);
  const rE = add(sh, s.ra[0], LEN.upperArm);
  const rH = add(rE, s.ra[1], LEN.forearm);
  const lK = add(s.hips, s.ll[0], LEN.thigh);
  const lF = add(lK, s.ll[1], LEN.shin);
  const rK = add(s.hips, s.rl[0], LEN.thigh);
  const rF = add(rK, s.rl[1], LEN.shin);
  const resolve = (p: PropSpec | undefined, p1?: [number, number]): [number, number] => {
    if (!p) return rH;
    if (p === 'rHand') return rH;
    if (p === 'p1') return p1 ?? rH;
    if (Array.isArray(p)) return p;
    return add(rH, p.racket, 14); // racket head centre, 14 units from the hand
  };
  const p1 = resolve(s.p1);
  const p2 = resolve(s.p2, p1);
  return [...head, ...sh, ...lE, ...lH, ...rE, ...rH, ...s.hips, ...lK, ...lF, ...rK, ...rF, ...p1, ...p2, s.a ?? 0];
}

/** Two-bone IK: joint between `a` and `b`, bent to the side of `bend` (+1 / -1). */
function ik(a: [number, number], b: [number, number], l1: number, l2: number, bend: 1 | -1): [number, number] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const ux = dx / d;
  const uy = dy / d;
  return [a[0] + ux * along - uy * h * bend, a[1] + uy * along + ux * h * bend];
}

/* ---------------- 1 · CRICKET: bowling ---------------- */
// run-up → gather leap (arm cocked) → delivery stride, arm vertical → release → follow-through, ball flies out
const cricket: SportTrack = {
  name: 'cricket',
  dur: 1150,
  frames: [
    { t: 0, ease: 1, v: fk({ hips: [38, 56], torso: 168, la: [70, 110], ra: [-35, -15], ll: [35, 5], rl: [-35, -75], p1: 'rHand' }) },
    { t: 0.32, ease: 1, v: fk({ hips: [46, 50], torso: 192, la: [165, 175], ra: [-70, -80], ll: [70, 10], rl: [-15, -50], p1: 'rHand' }) },
    { t: 0.52, ease: 2, v: fk({ hips: [52, 57], torso: 178, la: [80, 40], ra: [178, 178], ll: [40, 25], rl: [-40, -25], p1: 'rHand' }) },
    { t: 0.62, ease: 0, v: fk({ hips: [54, 57], torso: 160, la: [20, -10], ra: [100, 95], ll: [38, 20], rl: [-30, -10], p1: 'rHand' }) },
    { t: 1, ease: 3, v: fk({ hips: [57, 56.5], torso: 140, la: [-60, -40], ra: [15, -5], ll: [20, 5], rl: [50, 20], p1: [122, 60] }) },
  ],
};

/* ---------------- 2 · FOOTBALL: plant + kick ---------------- */
const BALL: [number, number] = [72, 81];
const football: SportTrack = {
  name: 'football',
  dur: 1100,
  frames: [
    { t: 0, ease: 1, v: fk({ hips: [36, 56], torso: 170, la: [-30, -15], ra: [40, 70], ll: [30, 10], rl: [-25, -60], p1: BALL, a: 0 }) },
    { t: 0.38, ease: 1, v: fk({ hips: [52, 56], torso: 165, la: [110, 130], ra: [-80, -70], ll: [12, 2], rl: [-45, -115], p1: BALL, a: 0 }) },
    { t: 0.52, ease: 2, v: fk({ hips: [53, 56], torso: 172, la: [100, 120], ra: [-60, -50], ll: [12, 2], rl: [25, 40], p1: BALL, a: 0 }) },
    { t: 0.8, ease: 3, v: fk({ hips: [56, 55], torso: 192, la: [60, 80], ra: [-70, -50], ll: [5, 0], rl: [95, 85], p1: [118, 81], a: 760 }) },
    // settle: kicking leg comes down, ball rolls out of frame
    { t: 1, ease: 1, v: fk({ hips: [57, 56], torso: 178, la: [30, 50], ra: [-40, -30], ll: [8, 0], rl: [45, 25], p1: [132, 81], a: 900 }) },
  ],
};

/* ---------------- 3 · BADMINTON: jump smash ---------------- */
const badminton: SportTrack = {
  name: 'badminton',
  dur: 1150,
  frames: [
    { t: 0, ease: 1, v: fk({ hips: [48, 59], torso: 168, la: [40, 70], ra: [55, 100], ll: [40, -20], rl: [-20, -50], p1: { racket: 150 }, p2: [74, 6], a: 0 }) },
    { t: 0.42, ease: 1, v: fk({ hips: [50, 47], torso: 196, la: [160, 165], ra: [168, -25], ll: [65, 0], rl: [5, -45], p1: { racket: -20 }, p2: [72, 16], a: 0 }) },
    { t: 0.56, ease: 2, v: fk({ hips: [51, 45], torso: 172, la: [30, 40], ra: [150, 140], ll: [55, 10], rl: [0, -35], p1: { racket: 135 }, p2: 'p1', a: 45 }) },
    { t: 0.68, ease: 0, v: fk({ hips: [52, 50], torso: 155, la: [-20, -10], ra: [80, 50], ll: [45, 0], rl: [-10, -40], p1: { racket: 40 }, p2: [104, 74], a: 45 }) },
    { t: 1, ease: 3, v: fk({ hips: [52, 59], torso: 162, la: [-30, -20], ra: [15, -15], ll: [40, -15], rl: [-15, -45], p1: { racket: -30 }, p2: [135, 112], a: 45 }) },
  ],
};

/* ---------------- 4 · CYCLING: pedalling (sampled from IK) ---------------- */
export const BIKE = {
  rear: [30, 74] as [number, number],
  front: [76, 74] as [number, number],
  wheelR: 12,
  crank: [50, 74] as [number, number],
  crankR: 6,
  seat: [44, 55] as [number, number],
  head: [66, 56] as [number, number],
  bars: [72, 50] as [number, number],
};
const CYCLE_REVS = 2;
function cyclingPose(p: number): Pose {
  const th = p * Math.PI * 2 * CYCLE_REVS - Math.PI / 2;
  const hips: [number, number] = [45, 52 + Math.sin(th * 2) * 0.4]; // tiny bob
  const torso = 130;
  const sh = add(hips, torso, LEN.torso);
  const head = add(sh, 112, LEN.neck);
  const hands: [number, number] = [BIKE.bars[0] + 1, BIKE.bars[1]];
  const elbow = ik(sh, hands, LEN.upperArm, LEN.forearm, 1);
  const lF: [number, number] = [BIKE.crank[0] + Math.cos(th) * BIKE.crankR, BIKE.crank[1] + Math.sin(th) * BIKE.crankR];
  const rF: [number, number] = [BIKE.crank[0] - Math.cos(th) * BIKE.crankR, BIKE.crank[1] - Math.sin(th) * BIKE.crankR];
  const lK = ik(hips, lF, LEN.thigh, LEN.shin, -1);
  const rK = ik(hips, rF, LEN.thigh, LEN.shin, -1);
  const wheelDeg = p * 360 * CYCLE_REVS * 2.2;
  // Both arms reach the bars; the near arm sits slightly lower.
  const elbow2 = ik(sh, [hands[0] - 1, hands[1] + 1], LEN.upperArm, LEN.forearm, 1);
  return [...head, ...sh, ...elbow2, hands[0] - 1, hands[1] + 1, ...elbow, ...hands, ...hips, ...lK, ...lF, ...rK, ...rF, ...BIKE.crank, ...BIKE.crank, wheelDeg];
}
const CYCLE_SAMPLES = 48;
const cycling: SportTrack = {
  name: 'cycling',
  dur: 1200,
  frames: Array.from({ length: CYCLE_SAMPLES + 1 }, (_, i) => ({ t: i / CYCLE_SAMPLES, ease: 0 as Ease, v: cyclingPose(i / CYCLE_SAMPLES) })),
};

/** Cricket → football → badminton → cycling → (loop). */
export const TRACKS: SportTrack[] = [cricket, football, badminton, cycling];
/** Body + prop morph between consecutive sports. */
export const TRANSITION_MS = 350;
export const LOOP_MS = TRACKS.reduce((s, tr) => s + tr.dur + TRANSITION_MS, 0);

/* ---------------- flat arrays for the UI-thread worklets ---------------- */
// Worklets capture plain arrays cheaply; nested objects are flattened here.
export const FLAT = {
  durs: TRACKS.map((tr) => tr.dur),
  frameStart: [] as number[], // index of each track's first frame in times/eases/values
  frameCount: TRACKS.map((tr) => tr.frames.length),
  times: [] as number[],
  eases: [] as number[],
  values: [] as number[], // frames × POSE_LEN
};
for (const tr of TRACKS) {
  FLAT.frameStart.push(FLAT.times.length);
  for (const f of tr.frames) {
    FLAT.times.push(f.t);
    FLAT.eases.push(f.ease);
    FLAT.values.push(...f.v);
  }
}

/** Reduce Motion still: cricket delivery stride, bowling arm high, ball in hand. */
export const STILL_POSE: Pose = cricket.frames[2]!.v;
export const STILL_SPORT = 0;
