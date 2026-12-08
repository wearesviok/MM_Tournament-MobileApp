import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, lv } from '@/theme';

const DOT = 8;
const PILL = 24;
const GAP = 8;
const MS = 250;
/** Grows each 8 pt dot to a ≥ 24 × 24 pt touch target without changing how it looks. */
const HIT = { top: 8, bottom: 8, left: 8, right: 8 };

/**
 * Carousel page dots (owner spec, Dec 2026): 8 × 8 navy (#0C1734) circles and a
 * 24 × 8 lime pill for the current page, 8 pt apart, centred. The pill eases
 * between pages over 250 ms (instant under Reduce Motion). On dark backgrounds
 * (`onDark`) the navy dots get a thin white-25% ring so they stay visible.
 * Pass `onSelect` to make the dots tappable (jump to that page).
 */
export function PageDots({ count, active, max = 5, onDark, onSelect }: { count: number; active: number; max?: number; onDark?: boolean; onSelect?: (index: number) => void }) {
  const n = Math.min(count, max);
  if (n <= 1) return null;
  const a = Math.min(active, n - 1);
  return (
    <View style={styles.row} accessibilityElementsHidden={!onSelect} importantForAccessibility={onSelect ? 'auto' : 'no-hide-descendants'}>
      {Array.from({ length: n }, (_, i) => (
        <Dot key={i} on={i === a} onDark={onDark} index={i} count={n} onSelect={onSelect} />
      ))}
    </View>
  );
}

function Dot({ on, onDark, index, count, onSelect }: { on: boolean; onDark?: boolean; index: number; count: number; onSelect?: (index: number) => void }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: reduced ? 0 : MS, easing: Easing.inOut(Easing.ease) });
  }, [on, p, reduced]);
  const anim = useAnimatedStyle(() => ({
    width: DOT + p.value * (PILL - DOT),
    backgroundColor: interpolateColor(p.value, [0, 1], [lv.dotNavy, colors.lime]),
    borderWidth: onDark ? 1 - p.value : 0,
  }));
  const dot = <Animated.View style={[styles.dot, onDark && styles.ring, anim]} />;
  if (!onSelect) return dot;
  return (
    <Pressable onPress={() => onSelect(index)} hitSlop={HIT} accessibilityRole="button" accessibilityLabel={`Slide ${index + 1} of ${count}`} accessibilityState={{ selected: on }}>
      {dot}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: GAP },
  dot: { height: DOT, borderRadius: 999 },
  ring: { borderColor: lv.dotRing },
});
