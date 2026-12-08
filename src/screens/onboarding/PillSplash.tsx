import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Logo } from '@/components/brand/Logo';
import { catalogById, SPLASH_STRIP } from '@/data/sportsCatalog';
import { ob } from '@/theme';
import { CatalogGlyph, T } from './kit';

const PILL_W = 132;
const PILL_H = 300;
const CIRCLE = 116;
const STRIP_TOP = 128;
const ICON = 34;
const ICON_GAP = 22;
const CYCLE = SPLASH_STRIP.length * (ICON + ICON_GAP);
const OPEN_MS = 600;
const AUTO_OPEN_MS = 4200;
const LIFT = -115;
const A11Y = 'Swipe up or tap to start';
const OPEN_EASE = Easing.bezier(0.7, 0, 0.2, 1);

function UpArrow() {
  return (
    <Svg width={46} height={46} viewBox="0 0 24 24">
      <Path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" stroke={ob.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** Seamless upward loop of outline sport icons (deep at 55%). */
function IconStrip({ reduced }: { reduced: boolean }) {
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    y.value = withRepeat(withTiming(-CYCLE, { duration: 10000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(y);
  }, [reduced, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const icons = [...SPLASH_STRIP, ...SPLASH_STRIP];
  return (
    <Animated.View style={[styles.stripCol, style]}>
      {icons.map((id, i) => (
        <View key={`${id}-${i}`} style={styles.stripIcon}>
          <CatalogGlyph icon={catalogById(id)!.icon} size={ICON} color={ob.sportAccent} />
        </View>
      ))}
    </Animated.View>
  );
}

/**
 * Splash: lime logo + tagline, and a white pill that rises from the bottom.
 * Swipe the pill up (or tap it) to open; it grows to fill the screen in blue
 * and hands over to Welcome. Opens by itself 4.2 s after mount.
 */
export function PillSplash({ onOpen, onLayout }: { onOpen: () => void; onLayout?: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const reduced = useReducedMotion();

  const logo = useSharedValue(0);
  const tagline = useSharedValue(0);
  const rise = useSharedValue(0); // 0 = below screen, 1 = in place
  const hint = useSharedValue(0);
  const nudge = useSharedValue(0);
  const drag = useSharedValue(0);
  const open = useSharedValue(0);
  const fired = useSharedValue(false);

  useEffect(() => {
    if (reduced) {
      logo.value = withTiming(1, { duration: 300 });
      tagline.value = withDelay(200, withTiming(1, { duration: 300 }));
      rise.value = withDelay(300, withTiming(1, { duration: 300 }));
      hint.value = withDelay(600, withTiming(1, { duration: 300 }));
      return;
    }
    logo.value = withDelay(150, withTiming(1, { duration: 800, easing: Easing.out(Easing.back(1.6)) }));
    tagline.value = withDelay(700, withTiming(1, { duration: 500 }));
    rise.value = withDelay(950, withSpring(1, { duration: 850, dampingRatio: 0.62 }));
    hint.value = withDelay(1700, withTiming(1, { duration: 400 }));
    nudge.value = withDelay(
      2200,
      withRepeat(withSequence(withTiming(-8, { duration: 800, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 800, easing: Easing.inOut(Easing.quad) })), -1, false),
    );
  }, [reduced, logo, tagline, rise, hint, nudge]);

  const doOpen = useCallback(() => {
    if (fired.get()) return;
    fired.set(true);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    cancelAnimation(nudge);
    rise.set(1);
    open.set(withTiming(1, { duration: reduced ? 250 : OPEN_MS, easing: OPEN_EASE }));
    setTimeout(onOpen, reduced ? 270 : OPEN_MS + 20);
  }, [fired, nudge, rise, open, reduced, onOpen]);

  useEffect(() => {
    const t = setTimeout(doOpen, AUTO_OPEN_MS);
    return () => clearTimeout(t);
  }, [doOpen]);

  const pan = Gesture.Pan()
    .minDistance(0)
    .onUpdate((e) => {
      drag.value = Math.max(0, -e.translationY);
    })
    .onEnd((e) => {
      const d = Math.max(0, -e.translationY);
      const moved = Math.hypot(e.translationX, e.translationY);
      if (d > 110 || moved < 6) {
        runOnJS(doOpen)();
      } else {
        drag.value = withSpring(0, { duration: 400, dampingRatio: 0.55 });
      }
    });

  const logoStyle = useAnimatedStyle(() => ({ opacity: logo.value * (1 - open.value), transform: [{ scale: 0.85 + 0.15 * logo.value }] }));
  const taglineStyle = useAnimatedStyle(() => ({ opacity: tagline.value * (1 - open.value) }));
  const hintStyle = useAnimatedStyle(() => ({
    opacity: hint.value * (1 - open.value) * interpolate(drag.value, [0, 60], [1, 0], 'clamp'),
  }));
  const pillStyle = useAnimatedStyle(() => {
    const h0 = PILL_H + drag.value;
    return {
      width: interpolate(open.value, [0, 1], [PILL_W, W]),
      height: interpolate(open.value, [0, 1], [h0, H]),
      borderTopLeftRadius: interpolate(open.value, [0, 1], [PILL_W / 2, 0]),
      borderTopRightRadius: interpolate(open.value, [0, 1], [PILL_W / 2, 0]),
      backgroundColor: interpolateColor(open.value, [0, 1], [ob.white, ob.blue]),
      transform: [{ translateY: interpolate(rise.value, [0, 1], [h0 * 1.05, 0]) }],
    };
  });
  const circleStyle = useAnimatedStyle(() => ({ opacity: 1 - open.value, transform: [{ scale: 1 - 0.4 * open.value }] }));
  const arrowStyle = useAnimatedStyle(() => ({ transform: [{ translateY: nudge.value }] }));
  const stripStyle = useAnimatedStyle(() => ({ opacity: interpolate(open.value, [0, 0.5], [1, 0], 'clamp') }));

  return (
    <View style={styles.root} onLayout={onLayout}>
      <StatusBar style="light" />
      <View style={[styles.center, { transform: [{ translateY: LIFT }] }]} pointerEvents="none">
        <Animated.View style={logoStyle}>
          <Logo width={250} color={ob.lime} />
        </Animated.View>
        <Animated.View style={taglineStyle}>
          <T size={12} w={600} em={0.32} style={styles.tagline}>
            PLAY · COMPETE · TRAIN
          </T>
        </Animated.View>
      </View>

      <Animated.View style={[styles.hint, { bottom: PILL_H + 18 }, hintStyle]} pointerEvents="none">
        <T size={11} w={800} em={0.28} color={ob.white70}>
          SWIPE UP TO START
        </T>
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View
          style={[styles.pill, pillStyle]}
          // Native: the whole pill is one button for screen readers. Web: the arrow
          // inside is the focusable button (a button can't contain a button).
          accessible={Platform.OS !== 'web'}
          accessibilityRole={Platform.OS !== 'web' ? 'button' : undefined}
          accessibilityLabel={Platform.OS !== 'web' ? A11Y : undefined}
          onAccessibilityTap={doOpen}
        >
          <Animated.View style={[styles.strip, stripStyle]} pointerEvents="none">
            <IconStrip reduced={reduced} />
            {/* 36 pt fade at the top so no icon shows above the circle. */}
            <Svg style={styles.fade} width={PILL_W} height={36}>
              <Defs>
                <LinearGradient id="f" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={ob.white} stopOpacity={1} />
                  <Stop offset="1" stopColor={ob.white} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width={PILL_W} height={36} fill="url(#f)" />
            </Svg>
          </Animated.View>

          <Animated.View style={[styles.circle, circleStyle]}>
            {/* Keyboard / web: Enter or Space on the arrow opens too. */}
            <Pressable onPress={doOpen} accessibilityRole="button" accessibilityLabel={A11Y} style={styles.circlePress}>
              <Animated.View style={arrowStyle}>
                <UpArrow />
              </Animated.View>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue, alignItems: 'center', overflow: 'hidden' },
  center: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  tagline: { marginTop: 18 },
  hint: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { position: 'absolute', bottom: 0, alignSelf: 'center', overflow: 'hidden', alignItems: 'center' },
  circle: { position: 'absolute', top: 8, width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, backgroundColor: ob.lime },
  circlePress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  strip: { position: 'absolute', top: STRIP_TOP, bottom: 0, width: PILL_W, overflow: 'hidden', alignItems: 'center' },
  stripCol: { alignItems: 'center', paddingTop: 12 },
  stripIcon: { height: ICON + ICON_GAP, justifyContent: 'flex-start' },
  fade: { position: 'absolute', top: 0, left: 0 },
});
