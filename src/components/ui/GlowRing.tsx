import { useEffect, useId } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '@/theme';

const SPIN_MS = 5000;

/**
 * Thin lime ring that turns slowly around a round button or icon badge: a faint full
 * track plus a bright arc that fades along its length, once every 5 s, with a soft
 * lime glow. Only the ring rotates (whatever it surrounds stays still). It ignores
 * touches and takes no layout space: position it absolutely, centred on the target,
 * via `style`. Static under Reduce Motion.
 */
export function GlowRing({
  size,
  stroke = 1.5,
  soft,
  style,
}: {
  size: number;
  stroke?: number;
  /** Quieter glow, for rings on dark cards. */ soft?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const id = `ring${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    turn.value = withRepeat(withTiming(360, { duration: SPIN_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(turn);
  }, [reduced, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const r = (size - stroke - 0.5) / 2;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ring, soft && styles.soft, { width: size, height: size, borderRadius: size / 2 }, style, spin]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.lime} stopOpacity={1} />
            <Stop offset="0.55" stopColor={colors.lime} stopOpacity={0.15} />
            <Stop offset="1" stopColor={colors.lime} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.lime} strokeOpacity={0.3} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={`url(#${id})`} strokeWidth={stroke + 0.5} fill="none" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', boxShadow: `0px 0px 10px ${colors.limeShadow}` },
  soft: { boxShadow: `0px 0px 12px ${colors.limeShadowSoft}` },
});
