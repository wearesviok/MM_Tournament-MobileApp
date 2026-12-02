import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useT } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { Text } from './Text';

/** Lime LIVE pill with a softly pulsing dot (static under Reduce Motion). */
export function LiveBadge({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    pulse.value = withRepeat(withTiming(0.25, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduced, pulse]);

  const dot = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View
      style={[styles.badge, size === 'sm' && styles.sm]}
      accessibilityRole="text"
      accessibilityLabel="Live"
    >
      <Animated.View style={[styles.dot, dot]} />
      <Text variant="overline" color="onLime" style={styles.label}>
        {t('common.live')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    height: 22,
    alignSelf: 'flex-start',
  },
  sm: { height: 18, paddingHorizontal: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.navy },
  label: { letterSpacing: 1.2 },
});
