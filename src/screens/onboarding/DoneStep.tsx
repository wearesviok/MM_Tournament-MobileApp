import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useOnboarding } from '@/state/onboarding';
import { useSession } from '@/state/session';
import { ob } from '@/theme';
import { ROUND, ROUND_AT, TickRound } from './TickRound';
import { T } from './kit';

/** From the words starting to Home opening. */
const READ_MS = 2500;
const BAR_W = 120;
/** The page fades in first; the round pops only once it can be seen. */
const FADE_MS = 260;

/** Rises into place `delay` ms after `go`. */
function Rise({ go, delay, children }: { go: boolean; delay: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (!go) return;
    v.set(reduced ? withTiming(1, { duration: 200 }) : withDelay(delay, withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) })));
  }, [v, go, delay, reduced]);
  const a = useAnimatedStyle(() => ({ opacity: v.get(), transform: [{ translateY: reduced ? 0 : 18 * (1 - v.get()) }] }));
  return <Animated.View style={[styles.rise, a]}>{children}</Animated.View>;
}

/**
 * "You're in": the lime round beats once, the words rise one after another, a thin bar fills, then Home opens by itself
 * (stack reset). Straight after "Verified" (`verified`) the round is already there; otherwise it pops in first.
 */
export function DoneStep() {
  const reduced = useReducedMotion();
  const { name, isGuest, returnTo } = useOnboarding();
  const { finishOnboarding } = useSession();
  const { verified } = useLocalSearchParams<{ verified?: string }>();
  const [go, setGo] = useState(false); // the round is in: beat, ring and words begin
  const pop = useSharedValue(verified ? 1 : 0);
  const tick = useSharedValue(verified ? 1 : 0);
  const beat = useSharedValue(1);
  const ring = useSharedValue(0);
  const leave = useSharedValue(0);
  const bar = useSharedValue(0);
  const firstName = name.trim().split(/\s+/)[0] ?? '';

  useEffect(() => {
    if (isGuest) finishOnboarding('guest');
    let t: ReturnType<typeof setTimeout>;
    // Each step sets the timer of the next, so a busy moment (saving, changing page) delays the show but never skips a part of it.
    const welcome = () => {
      setGo(true);
      leave.set(withTiming(1, { duration: 220 }));
      if (!reduced) {
        beat.set(withSequence(withTiming(1.14, { duration: 170, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 300, easing: Easing.inOut(Easing.quad) })));
        ring.set(withTiming(1, { duration: 950, easing: Easing.out(Easing.cubic) }));
      }
      bar.set(withDelay(500, withTiming(1, { duration: READ_MS - 700, easing: Easing.linear })));
      t = setTimeout(leaveForHome, READ_MS);
    };
    const popIn = () => {
      pop.set(reduced ? withTiming(1, { duration: 200 }) : withSpring(1, { duration: 480, dampingRatio: 0.6 }));
      tick.set(reduced ? 1 : withDelay(220, withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) })));
      t = setTimeout(welcome, 560);
    };
    const leaveForHome = () => {
      // Signed in from a gated action: go back to where the guest was (the gate resumes the action).
      if (returnTo) {
        router.dismissTo(returnTo as Href);
        return;
      }
      // Leave onboarding for good: Back can't return here.
      router.dismissAll();
      router.replace('/(tabs)');
    };
    t = verified ? setTimeout(welcome, 60) : setTimeout(popIn, FADE_MS);
    return () => clearTimeout(t);
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.get() === 0 ? 0 : 0.75 * (1 - ring.get()), transform: [{ scale: 1 + 1.7 * ring.get() }] }));
  const verifiedStyle = useAnimatedStyle(() => ({ opacity: 1 - leave.get(), transform: [{ translateY: reduced ? 0 : -14 * leave.get() }] }));
  const barStyle = useAnimatedStyle(() => ({ width: BAR_W * bar.get() }));
  const who = isGuest || !firstName ? 'guest' : `${firstName}!`;

  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <StatusBar style="light" />
      <Animated.View style={[styles.ring, ringStyle]} />
      <TickRound pop={pop} tick={tick} beat={beat} />
      {!!verified && (
        <Animated.View style={[styles.words, verifiedStyle]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <T size={34} w={900} align="center">
            Verified
          </T>
        </Animated.View>
      )}
      <View style={styles.words}>
        <Rise go={go} delay={120}>
          <T size={12} w={800} em={0.3} color={ob.lime}>
            {"YOU'RE IN"}
          </T>
        </Rise>
        <View style={styles.title} accessible accessibilityRole="header" accessibilityLabel={`Welcome, ${who}`}>
          <Rise go={go} delay={200}>
            <T size={34} w={900}>
              Welcome,
            </T>
          </Rise>
          <Rise go={go} delay={320}>
            <T size={34} w={900} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {who}
            </T>
          </Rise>
        </View>
        <Rise go={go} delay={440}>
          <T size={17} color={ob.white80} align="center" style={styles.sub}>
            {isGuest ? 'Have a look around' : 'Your passport is ready'}
          </T>
        </Rise>
        <Rise go={go} delay={500}>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, barStyle]} />
          </View>
        </Rise>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue, overflow: 'hidden' },
  ring: {
    position: 'absolute',
    left: '50%',
    top: `${ROUND_AT * 100}%`,
    width: ROUND,
    height: ROUND,
    marginLeft: -ROUND / 2,
    marginTop: -ROUND / 2,
    borderRadius: ROUND / 2,
    borderWidth: 2,
    borderColor: ob.lime,
  },
  // Same place as the word on the Verified page.
  words: { position: 'absolute', left: 0, right: 0, top: `${ROUND_AT * 100}%`, marginTop: ROUND / 2 + 20, paddingHorizontal: 28, alignItems: 'center' },
  rise: { maxWidth: '100%' },
  title: { marginTop: 8, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 9 },
  sub: { marginTop: 6 },
  track: { marginTop: 26, width: BAR_W, height: 4, borderRadius: 2, backgroundColor: ob.white18, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: ob.lime },
});
