import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ob } from '@/theme';

/** Lime round with a navy tick, at the same size and place on "Verified" and "Welcome", so one page runs into the other. */
export const ROUND = 76;
/** How far down the page its middle sits. */
export const ROUND_AT = 0.44;
const GLOW = 240;
const TICK = 'M5 12.5l4.6 4.6L19.5 7';
const TICK_LEN = 21;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** `pop` 0→1 brings the round and its glow in, `tick` 0→1 draws the tick, `beat` (1 = still) scales the round. */
export function TickRound({ pop, tick, beat }: { pop: SharedValue<number>; tick: SharedValue<number>; beat?: SharedValue<number> }) {
  // Its own name on each page: in a browser two gradients with one name hide each other while the pages swap.
  const glowId = `glow${useId().replace(/\W/g, '')}`;
  const glowStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get()), transform: [{ scale: 0.5 + 0.5 * pop.get() }] }));
  const roundStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get() * 2), transform: [{ scale: (0.45 + 0.55 * pop.get()) * (beat ? beat.get() : 1) }] }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: TICK_LEN * (1 - tick.get()) }));
  return (
    <>
      <Animated.View style={[styles.glow, glowStyle]}>
        <Svg width={GLOW} height={GLOW}>
          <Defs>
            <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={ob.lime} stopOpacity={0.22} />
              <Stop offset="1" stopColor={ob.lime} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={GLOW} height={GLOW} fill={`url(#${glowId})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.round, roundStyle]}>
        <Svg width={42} height={42} viewBox="0 0 24 24">
          <AnimatedPath d={TICK} fill="none" stroke={ob.blue} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[TICK_LEN, TICK_LEN * 2]} animatedProps={tickProps} />
        </Svg>
      </Animated.View>
    </>
  );
}

const centred = (size: number) => ({ position: 'absolute', left: '50%', top: `${ROUND_AT * 100}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }) as const;

const styles = StyleSheet.create({
  glow: centred(GLOW),
  round: {
    ...centred(ROUND),
    borderRadius: ROUND / 2,
    backgroundColor: ob.lime,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 0px 20px ${ob.lime40}`,
  },
});
