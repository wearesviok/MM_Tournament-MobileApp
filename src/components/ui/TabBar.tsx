import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useT, type TKey } from '@/i18n';
import { colors } from '@/theme';
import { Text } from './Text';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Same five tabs for guests and signed-in users. */
export const TABS: Record<string, { label: TKey; icon: IconName }> = {
  index: { label: 'tabs.home', icon: 'home-outline' },
  tournaments: { label: 'tabs.tournaments', icon: 'trophy-outline' },
  highlights: { label: 'tabs.highlights', icon: 'play-circle-outline' },
  teams: { label: 'tabs.teams', icon: 'people-outline' },
  passport: { label: 'tabs.passport', icon: 'id-card-outline' },
};

export const DOCK_HEIGHT = 66;
const SIDE = 16;
const BOTTOM_GAP = 10;
const PAD = 6;
const PILL_H = 52;
const PILL_PAD = 18;
const ICON = 22;
const ICON_GAP = 8;
const SPRING = { damping: 18, stiffness: 220, mass: 0.7 }; // ≈250 ms settle

/** Bottom padding every tab screen needs so the dock never covers content: dock + inset + gap + 24. */
export function useTabBarSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return DOCK_HEIGHT + BOTTOM_GAP + bottom + 24;
}

type DockLayout = { widths: number[]; weights: number[]; pillLeft: number; pillW: number };

/**
 * "Floating dock" tab bar for the existing Tabs navigator: Deep Blue capsule;
 * the active tab expands into a lime pill (icon + label in a row) that slides
 * and resizes with a spring. Inactive tabs: white icon + small label below
 * (icon-only on screens ≤ 360 pt; the accessibility label keeps the full name).
 */
export function FloatingDockTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { t } = useT();
  const reduced = useReducedMotion();
  const iconOnly = screenW <= 360;

  const routes = state.routes.filter((r) => TABS[r.name]);
  const n = routes.length;
  const activeIndex = Math.max(0, routes.findIndex((r) => r.key === state.routes[state.index]?.key));

  const [innerW, setInnerW] = useState(0);
  const [labelW, setLabelW] = useState<number[]>(() => routes.map(() => 0));
  const pos = useSharedValue(activeIndex);
  const inner = useSharedValue(0);
  const pillWidths = useSharedValue<number[]>(routes.map(() => 0));

  useEffect(() => {
    pos.value = reduced ? withTiming(activeIndex, { duration: 0 }) : withSpring(activeIndex, SPRING);
  }, [activeIndex, pos, reduced]);
  useEffect(() => {
    inner.value = innerW;
  }, [innerW, inner]);
  useEffect(() => {
    pillWidths.value = labelW.map((w) => PILL_PAD * 2 + ICON + ICON_GAP + (w || 60));
  }, [labelW, pillWidths]);

  // Every tab's width for the current (possibly fractional) position; the pill blends between tabs.
  const layout = useDerivedValue<DockLayout>(() => {
    const pw = pillWidths.value;
    const weights = pw.map((_, i) => Math.max(0, 1 - Math.abs(pos.value - i)));
    let aw = 0;
    for (let i = 0; i < pw.length; i++) aw += pw[i]! * weights[i]!;
    const inactive = Math.max(0, (inner.value - aw) / Math.max(1, n - 1));
    const widths = weights.map((wt, i) => inactive + wt * (pw[i]! - inactive));
    let x = 0;
    let pillLeft = 0;
    for (let i = 0; i < widths.length; i++) {
      pillLeft += x * weights[i]!;
      x += widths[i]!;
    }
    return { widths, weights, pillLeft, pillW: aw };
  });

  const pillStyle = useAnimatedStyle(() => ({ left: PAD + layout.value.pillLeft, width: layout.value.pillW }));
  const onLayout = (e: LayoutChangeEvent) => setInnerW(e.nativeEvent.layout.width - PAD * 2 - 2);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: bottom + BOTTOM_GAP }]}>
      <View style={styles.dock} onLayout={onLayout} accessibilityRole="tablist">
        {innerW > 0 && <Animated.View style={[styles.pill, pillStyle]} />}
        <View style={styles.row}>
          {routes.map((route, i) => {
            const cfg = TABS[route.name]!;
            const label = t(cfg.label);
            const focused = i === activeIndex;
            const onPress = () => {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            };
            return (
              <DockTab
                key={route.key}
                index={i}
                layout={layout}
                label={label}
                icon={cfg.icon}
                focused={focused}
                iconOnly={iconOnly}
                onPress={onPress}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                onMeasureLabel={(w) => setLabelW((prev) => (prev[i] === w ? prev : prev.map((v, j) => (j === i ? w : v))))}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

function DockTab({
  index,
  layout,
  label,
  icon,
  focused,
  iconOnly,
  onPress,
  onLongPress,
  onMeasureLabel,
}: {
  index: number;
  layout: SharedValue<DockLayout>;
  label: string;
  icon: IconName;
  focused: boolean;
  iconOnly: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onMeasureLabel: (w: number) => void;
}) {
  const box = useAnimatedStyle(() => ({ width: layout.value.widths[index] ?? 0 }));
  // Cross-fade between the inactive (white, stacked) and active (deep blue, row) faces.
  const activeFace = useAnimatedStyle(() => ({ opacity: layout.value.weights[index] ?? 0 }));
  const inactiveFace = useAnimatedStyle(() => ({ opacity: 1 - (layout.value.weights[index] ?? 0) }));
  return (
    <Animated.View style={[styles.tab, box]}>
      <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} style={styles.press}>
        <Animated.View style={[styles.face, inactiveFace]}>
          <Ionicons name={icon} size={ICON} color={colors.onBlue} />
          {!iconOnly && (
            <Text variant="v2DockLabel" color="onBlue" numberOfLines={1} maxFontSizeMultiplier={1}>
              {label}
            </Text>
          )}
        </Animated.View>
        <Animated.View style={[styles.face, styles.faceRow, activeFace]}>
          <Ionicons name={icon} size={ICON} color={colors.blueDeep} />
          <Text variant="v2DockActive" color="blueDeep" numberOfLines={1} maxFontSizeMultiplier={1}>
            {label}
          </Text>
        </Animated.View>
      </Pressable>
      {/* Hidden measurer: natural width of the active label, so it is never truncated. */}
      <View style={styles.measure} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="v2DockActive" color="blueDeep" onLayout={(e) => onMeasureLabel(Math.ceil(e.nativeEvent.layout.width))} maxFontSizeMultiplier={1}>
          {label}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: SIDE, right: SIDE },
  dock: {
    height: DOCK_HEIGHT,
    borderRadius: DOCK_HEIGHT / 2,
    backgroundColor: colors.blueDeep,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    padding: PAD,
    justifyContent: 'center',
    boxShadow: `0px 6px 16px ${colors.shadowBlue}`,
  },
  pill: { position: 'absolute', pointerEvents: 'none', top: PAD - 1, height: PILL_H, borderRadius: PILL_H / 2, backgroundColor: colors.lime },
  row: { flexDirection: 'row', alignItems: 'center', height: PILL_H },
  tab: { height: PILL_H, overflow: 'hidden' },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Decorative layers never take touches (style form works on web and native).
  face: { position: 'absolute', alignItems: 'center', justifyContent: 'center', gap: 2, pointerEvents: 'none' },
  faceRow: { flexDirection: 'row', gap: ICON_GAP },
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0, flexDirection: 'row', pointerEvents: 'none' },
});
