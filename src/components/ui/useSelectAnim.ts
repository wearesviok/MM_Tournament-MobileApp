import { useEffect } from 'react';
import { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

const MS = 200;

/**
 * Shared lime selection state (sport tiles + tournament filter chips):
 * fades background/border from `off` to `on` colours and gives a small
 * scale "pop" when something becomes selected. Instant under reduced motion.
 */
export function useSelectAnim(selected: boolean, off: { bg: string; border: string }, on: { bg: string; border: string }, pop = 1.06) {
  const reduced = useReducedMotion();
  const p = useSharedValue(selected ? 1 : 0);
  const s = useSharedValue(1);

  useEffect(() => {
    p.value = reduced ? (selected ? 1 : 0) : withTiming(selected ? 1 : 0, { duration: MS });
    if (selected && !reduced) s.value = withSequence(withTiming(pop, { duration: 110 }), withTiming(1, { duration: 150 }));
  }, [selected, reduced, pop, p, s]);

  return useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [off.bg, on.bg]),
    borderColor: interpolateColor(p.value, [0, 1], [off.border, on.border]),
    transform: [{ scale: s.value }],
  }));
}
