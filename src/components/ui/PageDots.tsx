import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';

/** Carousel indicator: active 28×4 lime, inactive 10×4 white at 50%, max 5. */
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
  row: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  dot: { width: 10, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.5)' },
  on: { width: 28, backgroundColor: colors.lime },
});
