import { StyleSheet, View } from 'react-native';
import { colors, lv } from '@/theme';

/**
 * v2 dots: active 20×6 pill, inactive 6×6 dots. Max 5.
 * Light screens: plain lime active pill (owner choice, Dec 2026; low contrast on
 * white, so its 22 pt length is what sets it apart from the 6 pt dots).
 * Dark screens (`onDark`): lime active pill, white-25% dots.
 */
export function PageDots({
  count,
  active,
  max = 5,
  onDark,
}: {
  count: number;
  active: number;
  max?: number;
  /** Dark screens: white-20% dots, #D4FF00 active pill. */ onDark?: boolean;
}) {
  const n = Math.min(count, max);
  if (n <= 1) return null;
  const a = Math.min(active, n - 1);
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={[styles.dot, onDark && styles.dotDark, i === a && (onDark ? styles.onDark : styles.on)]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.blueFaint },
  on: { width: 22, height: 8, borderRadius: 4, backgroundColor: colors.lime },
  dotDark: { backgroundColor: lv.dot },
  onDark: { width: 20, backgroundColor: lv.lime },
});
