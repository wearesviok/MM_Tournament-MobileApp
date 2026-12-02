import { memo } from 'react';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { clamp01, easeInOutSine, SPLASH_COLORS, STREAK_FRACTION, T } from './timeline';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  /** SVG path the streak travels along. */
  d: string;
  /** Path length in px (computed analytically by the caller). */
  length: number;
  t: SharedValue<number>;
  start: number;
  end: number;
  /** Easing applied to travel progress. */
  ease?: 'inOut' | 'linear';
};

/**
 * A glowing lime comet travelling along `d`:
 * soft wide glow + medium glow + bright narrow core at the head, leaving a
 * faint lime trail that fades out over T.trailFade after the phase ends.
 * The head runs past the end by one streak length so it "drains" into the
 * meeting point instead of popping out.
 */
export const Streak = memo(function Streak({ d, length, t, start, end, ease = 'inOut' }: Props) {
  const s = length * STREAK_FRACTION;
  const core = s * 0.55;
  const dashGlow = `${s} ${length + s * 2}`;
  const dashCore = `${core} ${length + s * 2}`;

  const head = (time: number) => {
    'worklet';
    const raw = clamp01((time - start) / (end - start));
    const p = ease === 'inOut' ? easeInOutSine(raw) : raw;
    return p * (length + s);
  };
  const visible = (time: number) => {
    'worklet';
    return time > start && time < end ? 1 : 0;
  };

  const glowWide = useAnimatedProps(() => ({
    strokeDashoffset: -(head(t.value) - s),
    strokeOpacity: 0.16 * visible(t.value),
  }));
  const glowMid = useAnimatedProps(() => ({
    strokeDashoffset: -(head(t.value) - s),
    strokeOpacity: 0.34 * visible(t.value),
  }));
  const coreProps = useAnimatedProps(() => ({
    strokeDashoffset: -(head(t.value) - core),
    strokeOpacity: visible(t.value),
  }));
  const trail = useAnimatedProps(() => {
    const drawn = Math.min(head(t.value), length);
    const fade = t.value <= end ? 1 : 1 - clamp01((t.value - end) / T.trailFade);
    return {
      strokeDashoffset: length - drawn,
      strokeOpacity: t.value > start ? 0.2 * fade : 0,
    };
  });

  return (
    <G fill="none" strokeLinecap="round" strokeLinejoin="round">
      <AnimatedPath d={d} stroke={SPLASH_COLORS.lime} strokeWidth={2} strokeDasharray={`${length} ${length}`} animatedProps={trail} />
      <AnimatedPath d={d} stroke={SPLASH_COLORS.lime} strokeWidth={14} strokeDasharray={dashGlow} animatedProps={glowWide} />
      <AnimatedPath d={d} stroke={SPLASH_COLORS.lime} strokeWidth={6} strokeDasharray={dashGlow} animatedProps={glowMid} />
      <AnimatedPath d={d} stroke={SPLASH_COLORS.core} strokeWidth={2.5} strokeDasharray={dashCore} animatedProps={coreProps} />
    </G>
  );
});
