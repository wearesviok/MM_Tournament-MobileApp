import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutRectangle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ob } from '@/theme';
import { BOX_GAP, BOX_H, BOX_RADIUS, OTP_LEN } from './OtpSection';
import { T } from './kit';

const ONE = 96;
const GLOW = 420;
const MERGE_MS = 480;
const TICK = 'M5 12.5l4.6 4.6L19.5 7';
const TICK_LEN = 21;
/** From the merge starting to the next page opening: long enough to read "Verified". */
export const VERIFIED_MS = 2000;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** One of the six boxes, sliding from where it stood to the middle of the page. */
function Slider({ from, to, merge, one }: { from: LayoutRectangle; to: { x: number; y: number }; merge: SharedValue<number>; one: SharedValue<number> }) {
  const dx = to.x - (from.x + from.width / 2);
  const dy = to.y - (from.y + from.height / 2);
  const a = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, one.get() * 2), transform: [{ translateX: dx * merge.get() }, { translateY: dy * merge.get() }] }));
  return <Animated.View style={[styles.slider, { left: from.x, top: from.y, width: from.width, height: from.height }, a]} />;
}

/** Covers the whole page: the six OTP boxes slide into one, a tick draws in it, and "Verified" shows below. `from` is the row of boxes in window coordinates. */
export function VerifiedOverlay({ from }: { from: LayoutRectangle }) {
  const reduced = useReducedMotion();
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const [frame, setFrame] = useState<LayoutRectangle | null>(null);
  const cover = useSharedValue(0);
  const merge = useSharedValue(0);
  const one = useSharedValue(0);
  const tick = useSharedValue(0);

  useEffect(() => {
    if (!frame) return;
    if (reduced) {
      cover.set(withTiming(1, { duration: 200 }));
      merge.set(1);
      one.set(1);
      tick.set(1);
      return;
    }
    cover.set(withTiming(1, { duration: 320 }));
    merge.set(withTiming(1, { duration: MERGE_MS, easing: Easing.inOut(Easing.cubic) }));
    one.set(withDelay(MERGE_MS - 60, withSpring(1, { duration: 480, dampingRatio: 0.6 })));
    tick.set(withDelay(MERGE_MS + 180, withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) })));
  }, [frame, reduced, cover, merge, one, tick]);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.get() }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, one.get()), transform: [{ scale: 0.5 + 0.5 * one.get() }] }));
  const oneStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, one.get() * 2), transform: [{ scale: 0.6 + 0.4 * one.get() }] }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: tick.get(), transform: [{ translateY: 14 * (1 - tick.get()) }] }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: TICK_LEN * (1 - tick.get()) }));

  const mid = frame ? { x: frame.width / 2, y: frame.height * 0.44 } : { x: 0, y: 0 };
  const boxW = (from.width - BOX_GAP * (OTP_LEN - 1)) / OTP_LEN;

  return (
    <View
      ref={root}
      collapsable={false}
      onLayout={() => root.current?.measureInWindow((x, y, width, height) => setFrame({ x, y, width, height }))}
      style={styles.root}
      accessibilityViewIsModal
    >
      <Animated.View style={[styles.cover, coverStyle]} />
      {frame && (
        <>
          <Animated.View style={[styles.glow, { left: mid.x - GLOW / 2, top: mid.y - GLOW / 2 }, glowStyle]}>
            <Svg width={GLOW} height={GLOW}>
              <Defs>
                <RadialGradient id="verifiedGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={ob.lime} stopOpacity={0.22} />
                  <Stop offset="1" stopColor={ob.lime} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width={GLOW} height={GLOW} fill="url(#verifiedGlow)" />
            </Svg>
          </Animated.View>
          {!reduced &&
            Array.from({ length: OTP_LEN }, (_, i) => (
              <Slider key={i} from={{ x: from.x - frame.x + i * (boxW + BOX_GAP), y: from.y - frame.y, width: boxW, height: BOX_H }} to={mid} merge={merge} one={one} />
            ))}
          <Animated.View style={[styles.one, { left: mid.x - ONE / 2, top: mid.y - ONE / 2 }, oneStyle]}>
            <Svg width={52} height={52} viewBox="0 0 24 24">
              <AnimatedPath d={TICK} fill="none" stroke={ob.lime} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[TICK_LEN, TICK_LEN * 2]} animatedProps={tickProps} />
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.word, { top: mid.y + ONE / 2 + 26 }, wordStyle]} accessibilityLiveRegion="polite">
            <T size={40} w={900} align="center" accessibilityRole="header">
              Verified
            </T>
          </Animated.View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: ob.blue },
  glow: { position: 'absolute', width: GLOW, height: GLOW },
  slider: { position: 'absolute', borderRadius: BOX_RADIUS, borderWidth: 2.5, borderColor: ob.lime, boxShadow: `0px 0px 12px ${ob.lime40}` },
  one: {
    position: 'absolute',
    width: ONE,
    height: ONE,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: ob.lime,
    backgroundColor: ob.blue,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 0px 34px ${ob.lime40}`,
  },
  word: { position: 'absolute', left: 0, right: 0 },
});
