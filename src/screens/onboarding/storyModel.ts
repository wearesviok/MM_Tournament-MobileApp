/** Onboarding story (Dec 2026): one ball through four sports. Times are seconds in the video, set when it was rendered. */
export const STORY = [
  { key: 'football', title: 'Organise a tournament', start: 0, end: 3.8, jump: 0, dark: true },
  { key: 'cricket', title: 'Challenge any team', start: 3.8, end: 7.4, jump: 3.8, dark: false },
  // The next two start inside a wipe, so a jump lands just after it.
  { key: 'basketball', title: 'Watch highlights', start: 7.4, end: 13, jump: 7.76, dark: true },
  { key: 'tennis', title: 'Build your sports passport', start: 13, end: 17.9, jump: 13.36, dark: false },
] as const;

export type Scene = (typeof STORY)[number];
/** The scene at an index; out-of-range indexes get the nearest one. */
export const sceneOf = (i: number): Scene => STORY[Math.max(0, Math.min(STORY.length - 1, i))] as Scene;

export const sceneAt = (sec: number) => {
  for (let i = STORY.length - 1; i > 0; i--) if (sec >= sceneOf(i).start) return i;
  return 0;
};

/** Where a tap goes: a scene index, or 'end' after the last one. */
export const tapTarget = (scene: number, dir: 1 | -1): number | 'end' => (scene + dir >= STORY.length ? 'end' : Math.max(0, scene + dir));

/** The short cut (9:16) keeps its titles on squat phones; the tall one fills modern screens. */
export const isShortScreen = (width: number, height: number) => height / width < 1.95;

/** Seconds the ball takes to shrink, drop, bounce and become the button. */
export const DROP_SEC = 1.8;

/** Ball centre and radius at `v` seconds. `bx`, `by`, `br`: the button it lands on. */
export function dropAt(v: number, W: number, H: number, bx: number, by: number, br: number) {
  'worklet';
  const part = (a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const ease = (k: number) => k * k * (3 - 2 * k);
  const hop = (a: number, b: number, top: number) => 4 * top * part(a, b) * (1 - part(a, b));
  const r = v < 0.5 ? mix(Math.hypot(W, H) * 0.63, W * 0.19, 1 - (1 - part(0, 0.5)) ** 3) : mix(W * 0.19, br, ease(part(0.5, 1.5)));
  const x = v < 0.5 ? mix(W / 2, W * 0.42, ease(part(0, 0.5))) : mix(W * 0.42, bx, part(0.5, 1.6));
  const floor = by + br - r;
  const y = v < 0.5 ? mix(H / 2, H * 0.46, ease(part(0, 0.5))) : v < 0.85 ? mix(H * 0.46, floor, part(0.5, 0.85) ** 2) : floor - hop(0.85, 1.3, H * 0.15) - hop(1.3, 1.6, H * 0.05) - hop(1.6, 1.78, H * 0.014);
  const hit = (at: number, size: number) => Math.max(0, 1 - Math.abs(v - at) / 0.06) * size;
  return { x, y, r, squash: hit(0.85, 0.28) + hit(1.3, 0.16) + hit(1.6, 0.08) };
}
