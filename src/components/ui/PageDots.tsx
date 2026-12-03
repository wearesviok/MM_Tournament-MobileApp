import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';

/** v2 dots: active 20×6 lime pill, inactive 6×6 blue at 25%. Max 5. */
export function PageDots({ count, active, max = 5 }: { count: number; active: number; max?: number }) {
  const n = Math.min(count, max);
  if (n <= 1) return null;
  const a = Math.min(active, n - 1);
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={[styles.dot, i === a && styles.on]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.blueFaint },
  on: { width: 20, backgroundColor: colors.lime },
});
