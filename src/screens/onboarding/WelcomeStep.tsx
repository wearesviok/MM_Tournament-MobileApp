import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand/Logo';
import { useOnboarding } from '@/state/onboarding';
import { ob } from '@/theme';
import { ArrowButton, PressScale, SIDE, T } from './kit';

type Tone = 'lime' | 'deep' | 'white';
type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Positions are for a 346 pt content width; x scales with the device. */
const CHIPS: { label: string; tone: Tone; x: number; y: number; rot: number; icon: Icon }[] = [
  { label: 'Join tournaments', tone: 'lime', x: 0, y: 4, rot: -5, icon: 'trophy-outline' },
  { label: 'Find players', tone: 'deep', x: 168, y: 56, rot: 5, icon: 'account-group-outline' },
  { label: 'Build your sports passport', tone: 'white', x: 0, y: 110, rot: 3, icon: 'badge-account-outline' },
  { label: 'Watch highlights', tone: 'deep', x: 138, y: 164, rot: -4, icon: 'play-circle-outline' },
  { label: 'Organise your tournament', tone: 'lime', x: 14, y: 218, rot: 4, icon: 'calendar-month-outline' },
];
const PILE_H = 268;
const BASE_W = 346;

const TONES: Record<Tone, { bg: string; circle: string; icon: string; text: string }> = {
  lime: { bg: ob.lime, circle: ob.deep, icon: ob.lime, text: ob.ink },
  white: { bg: ob.white, circle: ob.paleLime, icon: ob.ink, text: ob.ink },
  // White like the passport chip, so it stands out on the navy page; the navy circle tells them apart.
  deep: { bg: ob.white, circle: ob.deep, icon: ob.lime, text: ob.ink },
};

function FeatureChip({ chip, index, contentW, scale }: { chip: (typeof CHIPS)[number]; index: number; contentW: number; scale: number }) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const p = useSharedValue(0);
  useEffect(() => {
    const delay = 120 + index * 90;
    p.value = reduced ? withDelay(delay, withTiming(1, { duration: 250 })) : withDelay(delay, withSpring(1, { duration: 750, dampingRatio: 0.6 }));
  }, [index, p, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 1.6),
    transform: reduced ? [{ rotate: `${chip.rot}deg` }] : [{ translateY: (1 - p.value) * -340 }, { rotate: `${chip.rot * p.value}deg` }],
  }));
  const t = TONES[chip.tone];
  // Scale x to the device, and keep the chip ≥ 6 pt inside the right edge (rotation adds a little width).
  const left = w ? Math.max(0, Math.min(chip.x * scale, contentW - w - 6)) : chip.x * scale;
  return (
    <Animated.View
      onLayout={(e) => setW(Math.ceil(e.nativeEvent.layout.width))}
      style={[styles.chip, { left, top: chip.y, backgroundColor: t.bg }, style]}
      accessibilityLabel={chip.label}
    >
      <View style={[styles.chipCircle, { backgroundColor: t.circle }]}>
        <MaterialCommunityIcons name={chip.icon} size={18} color={t.icon} />
      </View>
      <T size={14} w={800} color={t.text} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {chip.label}
      </T>
    </Animated.View>
  );
}

/** Welcome: logo, "EVERY GAME STARTS HERE.", the tilted feature-chip pile, tags, Get started + guest card. */
export function WelcomeStep() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { set } = useOnboarding();
  const contentW = width - SIDE * 2;
  const scale = contentW / BASE_W;
  // Short phones (iPhone SE): tighten the top padding and the pile a little.
  const compact = height < 720;

  const guest = () => {
    set({ isGuest: true });
    router.push('/onboarding/done');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: Math.max(insets.top + 14, compact ? 24 : 56), paddingBottom: Math.max(insets.bottom, 12) + 18 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Logo width={120} color={ob.lime} />
        <View style={styles.flex} />

        <View>
          <T size={42} w={900} lh={43} accessibilityRole="header">
            EVERY GAME{'\n'}
            <T size={42} w={900} lh={43} color={ob.lime}>
              STARTS HERE.
            </T>
          </T>
          <View style={[styles.pile, { height: compact ? PILE_H - 18 : PILE_H, transform: compact ? [{ scale: 0.94 }] : undefined }]}>
            {CHIPS.map((c, i) => (
              <FeatureChip key={c.label} chip={c} index={i} contentW={contentW} scale={scale} />
            ))}
          </View>
          <View style={styles.tags}>
            {['55+ sports', 'Free to join', 'All skill levels'].map((tag) => (
              <View key={tag} style={styles.tag}>
                <T size={11.5} w={700} color={ob.lime} numberOfLines={1}>
                  {tag}
                </T>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.flex} />

        <View style={styles.ctaRow}>
          <T size={12.5} w={800} em={0.2} accessibilityElementsHidden importantForAccessibility="no">
            GET STARTED
          </T>
          <ArrowButton onPress={() => router.push('/onboarding/phone')} label="Get started" />
        </View>

        <PressScale scale={0.98} onPress={guest} accessibilityRole="button" accessibilityLabel="Continue as guest. Look around first, sign up later" style={styles.guest}>
          <View style={styles.guestIcon}>
            <Ionicons name="eye-outline" size={22} color={ob.lime} />
          </View>
          <View style={styles.guestText}>
            <T size={16} w={800} numberOfLines={1}>
              Continue as guest
            </T>
            <T size={12.5} color={ob.white60} numberOfLines={1}>
              Look around first, sign up later
            </T>
          </View>
          <View style={styles.guestChevron}>
            <Ionicons name="chevron-forward" size={16} color={ob.white} />
          </View>
        </PressScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue },
  scroll: { flexGrow: 1, paddingHorizontal: SIDE },
  flex: { flexGrow: 1, minHeight: 16 },
  pile: { marginTop: 26 },
  chip: {
    position: 'absolute',
    height: 42,
    borderRadius: 21,
    paddingLeft: 6,
    paddingRight: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    boxShadow: `0px 6px 18px ${ob.chipShadow}`,
  },
  chipCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  tag: { borderWidth: 1, borderColor: ob.lime40, borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10 },
  ctaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  guest: {
    marginTop: 14,
    height: 66,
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
