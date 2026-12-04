import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useOnboarding } from '@/state/onboarding';
import { useSession } from '@/state/session';
import { ob } from '@/theme';
import { T } from './kit';

const AUTO_MS = 2000;

/** "You're in": lime check pops in, a thin bar fills, then Home opens by itself (stack reset). */
export function DoneStep() {
  const reduced = useReducedMotion();
  const { name, isGuest, returnTo } = useOnboarding();
  const { finishOnboarding } = useSession();
  const pop = useSharedValue(0);
  const bar = useSharedValue(0);
  const firstName = name.trim().split(/\s+/)[0] ?? '';

  useEffect(() => {
    if (isGuest) finishOnboarding('guest');
    pop.value = reduced ? withTiming(1, { duration: 200 }) : withSpring(1, { duration: 500, dampingRatio: 0.55 });
    bar.value = withTiming(1, { duration: 1900, easing: Easing.linear });
    const t = setTimeout(() => {
      // Signed in from a gated action: go back to where the guest was (the gate resumes the action).
      if (returnTo) {
        router.dismissTo(returnTo as Href);
        return;
      }
      // Leave onboarding for good: Back can't return here.
      router.dismissAll();
      router.replace('/(tabs)');
    }, AUTO_MS);
    return () => clearTimeout(t);
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const popStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 2), transform: [{ scale: 0.4 + 0.6 * pop.value }] }));
  const barStyle = useAnimatedStyle(() => ({ width: 120 * bar.value }));

  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <StatusBar style="light" />
      <Animated.View style={[styles.check, popStyle]}>
        <Ionicons name="checkmark" size={56} color={ob.ink} />
      </Animated.View>
      <T size={12} w={800} em={0.3} color={ob.lime} style={styles.kicker}>
        {"YOU'RE IN"}
      </T>
      <T size={34} w={900} align="center" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.title} accessibilityRole="header">
        {isGuest || !firstName ? 'Welcome, guest' : `Welcome, ${firstName}!`}
      </T>
      <T size={17} color={ob.white80} style={styles.sub}>
        {isGuest ? 'Have a look around' : 'Your passport is ready'}
      </T>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, barStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  check: { width: 110, height: 110, borderRadius: 55, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  kicker: { marginTop: 28 },
  title: { marginTop: 10 },
  sub: { marginTop: 8 },
  track: { marginTop: 34, width: 120, height: 4, borderRadius: 2, backgroundColor: ob.white20, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: ob.lime },
});
