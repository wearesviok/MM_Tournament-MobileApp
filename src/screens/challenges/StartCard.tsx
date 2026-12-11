import { useState } from 'react';
import { Platform, Pressable, StyleSheet, type NativeSyntheticEvent, type TargetedEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { ChallengeCategory } from '@/services/teamChallenges';
import { ch } from '@/theme/colors';
import { Heavy } from './ChallengeSheet';
import { TypeBadge } from './TypeBadge';

const PRESS = { duration: 150, easing: Easing.out(Easing.quad) };

/** Keyboard focus only (web `:focus-visible`); a tap or click must not draw the outline. */
function isFocusVisible(e: NativeSyntheticEvent<TargetedEvent>) {
  if (Platform.OS !== 'web') return true;
  const el = e.target as unknown as { matches?: (q: string) => boolean };
  return el.matches?.(':focus-visible') ?? false;
}

/**
 * "Start a challenge" square card: neumorphic on the page colour (raised at rest, inset when pressed),
 * navy badge with a lime ring. Pressed: scales to 0.98 over 150 ms; with reduced motion, no scale (inset shadow only).
 */
export function StartCard({ type, label, small, onPress }: { type: ChallengeCategory; label: string; small: boolean; onPress: () => void }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);
  const [focus, setFocus] = useState(false);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const press = (on: boolean) => {
    setPressed(on);
    if (!reduce) scale.set(withTiming(on ? 0.98 : 1, PRESS));
  };

  return (
    <Animated.View style={[styles.wrap, anim]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        onFocus={(e) => setFocus(isFocusVisible(e))}
        onBlur={() => setFocus(false)}
        accessibilityRole="button"
        accessibilityLabel={`Start a ${label} challenge`}
        style={[styles.card, small && styles.small, pressed && styles.pressed, focus && styles.focus]}
      >
        {/* Small phones (~320 pt, cards ≈ 65 px): a smaller badge and label so they fit the square. */}
        <TypeBadge type={type} ring={small ? 32 : 40} icon={small ? 16 : 20} stroke={2} fill={ch.navy} shadow={ch.neuBadge} />
        <Heavy size={small ? 12 : 15} color={ch.navy} numberOfLines={1} maxFontSizeMultiplier={1} style={small ? styles.labelSmall : styles.label}>
          {label}
        </Heavy>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Square: equal width (flex 1), height = width; wider screens: at most 110 px (row centres them).
  wrap: { flex: 1, minWidth: 0, maxWidth: 110, aspectRatio: 1 },
  card: {
    flex: 1,
    borderRadius: 20,
    backgroundColor: ch.page,
    borderWidth: 1,
    borderColor: ch.neuEdge,
    boxShadow: ch.neuRaised,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  small: { gap: 4, paddingVertical: 4 },
  label: { lineHeight: 18 },
  labelSmall: { lineHeight: 15 },
  pressed: { boxShadow: ch.neuInset },
  focus: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: ch.navy, outlineOffset: 3 },
});
