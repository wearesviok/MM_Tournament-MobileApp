import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { colors, radius } from '@/theme';

const PulseCtx = createContext<SharedValue<number> | null>(null);

/**
 * Wrap a group of <Skeleton/> blocks so they pulse in sync from one shared
 * value (cheap: one animation per group). Static under Reduce Motion.
 */
export function SkeletonGroup({ children, style, label = 'Loading' }: { children: ReactNode; style?: StyleProp<ViewStyle>; label?: string }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    v.value = withRepeat(withTiming(0.45, { duration: 750, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(v);
  }, [reduced, v]);
  return (
    <PulseCtx.Provider value={v}>
      <View style={style} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
        {children}
      </View>
    </PulseCtx.Provider>
  );
}

export function Skeleton({
  width = '100%',
  height = 14,
  r = radius.sm,
  tone = 'light',
  style,
}: {
  width?: DimensionValue;
  height?: DimensionValue;
  r?: number;
  tone?: 'light' | 'navy';
  style?: StyleProp<ViewStyle>;
}) {
  const v = useContext(PulseCtx);
  const anim = useAnimatedStyle(() => ({ opacity: v ? v.value : 1 }));
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: r, backgroundColor: tone === 'navy' ? 'rgba(255,255,255,0.12)' : colors.skeleton },
        anim,
        style,
      ]}
    />
  );
}
