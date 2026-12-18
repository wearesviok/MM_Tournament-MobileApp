import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand/Logo';
import { useFontsReady } from '@/state/fontsReady';
import { useOnboarding } from '@/state/onboarding';
import { fontFamily, ob } from '@/theme';
import { PressScale, SIDE, T } from './kit';
import { DROP_SEC, dropAt, STORY } from './storyModel';
import { WelcomeStory } from './WelcomeStory';

/** One icon per feature (the sport balls belong to the story only). */
const ICONS = {
  football: 'trophy',
  cricket: 'sword-cross',
  basketball: 'play',
  tennis: 'card-account-details',
} as const;
const DROP = require('../../../assets/images/onboarding/drop.png');

const BTN = 60;
const GUEST_H = 66;
const GAP = 14;

/** Fades and slides its content in, `at` seconds into the ball drop. */
function Reveal({ at, clock, x = 0, y = 0, children }: { at: number; clock: SharedValue<number>; x?: number; y?: number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => {
    const k = 1 - (1 - Math.max(0, Math.min(1, (clock.value - at) / 0.4))) ** 3;
    return { opacity: k, transform: [{ translateX: (1 - k) * x }, { translateY: (1 - k) * y }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The story's last ball: starts as the lime screen, drops, bounces and lands as the Sign in button. */
function DropBall({ clock, W, H, bx, by }: { clock: SharedValue<number>; W: number; H: number; bx: number; by: number }) {
  const ball = useAnimatedStyle(() => {
    const b = dropAt(clock.value, W, H, bx, by, BTN / 2);
    const size = b.r * 2;
    return {
      opacity: clock.value >= DROP_SEC ? 0 : 1,
      width: size,
      height: size,
      borderRadius: b.r,
      transform: [{ translateX: b.x - b.r }, { translateY: b.y - b.r + b.r * b.squash }, { scaleX: 1 + b.squash }, { scaleY: 1 - b.squash }, { rotate: `${clock.value * 260}deg` }],
    };
  });
  const seam = useAnimatedStyle(() => ({ opacity: Math.min(1, clock.value / 0.2) * (1 - Math.max(0, Math.min(1, (clock.value - 1.5) / 0.25))) }));
  return (
    <Animated.View style={[styles.ball, ball]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, seam]}>
        <Image source={DROP} style={styles.fill} contentFit="fill" />
      </Animated.View>
    </Animated.View>
  );
}

function Welcome({ still }: { still: boolean }) {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const ready = useFontsReady();
  const { set } = useOnboarding();
  const [box, setBox] = useState({ w: win.width, h: win.height });
  const clock = useSharedValue(still ? 9 : 0);
  useEffect(() => {
    if (!still) clock.set(withTiming(3, { duration: 3000, easing: Easing.linear }));
  }, [clock, still]);

  // Short phones (iPhone SE): tighter spacing.
  const compact = box.h < 720;
  const bottom = Math.max(insets.bottom, 12) + 18;
  const headline = { fontFamily: ready ? fontFamily.displayHeavyItalic : undefined, fontSize: Math.min(80, (box.w - SIDE * 2) * 0.186), lineHeight: Math.min(80, (box.w - SIDE * 2) * 0.186) };
  const button = useAnimatedStyle(() => ({ opacity: clock.value >= DROP_SEC - 0.05 ? 1 : 0 }));

  const guest = () => {
    set({ isGuest: true });
    router.push('/onboarding/done');
  };

  return (
    <View style={styles.root} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + (compact ? 20 : 44) }]} showsVerticalScrollIndicator={false} bounces={false}>
        <Reveal at={0.45} clock={clock} y={-20}>
          <Logo width={compact ? 150 : 190} color={ob.lime} />
        </Reveal>
        <View accessible accessibilityRole="header" accessibilityLabel="Every game starts here." style={{ marginTop: compact ? 18 : 34 }}>
          <Reveal at={0.75} clock={clock} y={40}>
            <T size={80} style={headline} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit>
              EVERY GAME
            </T>
          </Reveal>
          <Reveal at={0.87} clock={clock} y={40}>
            <T size={80} style={headline} color={ob.lime} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit>
              STARTS HERE.
            </T>
          </Reveal>
        </View>
        <View style={[styles.list, { paddingTop: compact ? 16 : 32, paddingBottom: compact ? 0 : 30, gap: compact ? 8 : 14 }]}>
          {STORY.map((s, i) => (
            <Reveal key={s.key} at={1.1 + i * 0.11} clock={clock} x={40}>
              <View style={styles.item}>
                <View style={[styles.icon, compact && styles.iconSmall]}>
                  <MaterialCommunityIcons name={ICONS[s.key]} size={compact ? 20 : 25} color={ob.blue} />
                </View>
                <T size={compact ? 17 : 20} w={800} style={styles.shrink}>
                  {s.title}
                </T>
              </View>
            </Reveal>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: bottom }]}>
        <View style={styles.ctaRow}>
          <Reveal at={1.55} clock={clock}>
            <T size={compact ? 12.5 : 15} w={800} em={compact ? 0.08 : 0.12} numberOfLines={1} maxFontSizeMultiplier={1.1} accessibilityElementsHidden importantForAccessibility="no">
              GET STARTED TO SIGN IN
            </T>
          </Reveal>
          <Animated.View style={button}>
            <PressScale onPress={() => router.push('/onboarding/phone')} accessibilityRole="button" accessibilityLabel="Get started to sign in" style={styles.btn}>
              <Ionicons name="arrow-forward" size={28} color={ob.blue} />
            </PressScale>
          </Animated.View>
        </View>
        <Reveal at={1.55} clock={clock} y={20}>
          <PressScale scale={0.98} onPress={guest} accessibilityRole="button" accessibilityLabel="Continue as guest. Look around first, sign up later" style={styles.guest}>
            <View style={styles.guestIcon}>
              <Ionicons name="eye-outline" size={22} color={ob.lime} />
            </View>
            <View style={styles.guestText}>
              <T size={16} w={800} numberOfLines={1}>
                Continue as guest
              </T>
              <T size={12.5} color={ob.white65} numberOfLines={1}>
                Look around first, sign up later
              </T>
            </View>
            <View style={styles.guestChevron}>
              <Ionicons name="chevron-forward" size={16} color={ob.white} />
            </View>
          </PressScale>
        </Reveal>
      </View>
      {!still && <DropBall clock={clock} W={box.w} H={box.h} bx={box.w - SIDE - BTN / 2} by={box.h - bottom - GUEST_H - GAP - BTN / 2} />}
    </View>
  );
}

/** Welcome: the four-sport story, then "EVERY GAME STARTS HERE." with Sign in + guest. Reduce Motion skips the story. */
export function WelcomeStep() {
  const reduced = useReducedMotion();
  const [told, setTold] = useState(false);
  const done = useCallback(() => setTold(true), []);
  if (!reduced && !told) return <WelcomeStory onDone={done} />;
  return <Welcome still={reduced} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue, overflow: 'hidden' },
  scroll: { flexGrow: 1, paddingHorizontal: SIDE, paddingBottom: 16 },
  shrink: { flexShrink: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  // Sits low, next to Sign in; the space under the headline is where the ball drops.
  list: { marginTop: 'auto' },
  icon: { width: 46, height: 46, borderRadius: 15, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  iconSmall: { width: 36, height: 36, borderRadius: 12 },
  ball: { position: 'absolute', left: 0, top: 0, backgroundColor: ob.lime, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  footer: { paddingHorizontal: SIDE, paddingTop: 8 },
  ctaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: BTN, marginBottom: GAP },
  btn: { width: BTN, height: BTN, borderRadius: BTN / 2, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  guest: {
    height: GUEST_H,
    borderRadius: 20,
    backgroundColor: ob.white8,
    borderWidth: 1.5,
    borderColor: ob.white18,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    gap: 12,
  },
  guestIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: ob.lime14, alignItems: 'center', justifyContent: 'center' },
  guestText: { flex: 1, minWidth: 0 },
  guestChevron: { width: 30, height: 30, borderRadius: 15, backgroundColor: ob.white10, alignItems: 'center', justifyContent: 'center' },
});
