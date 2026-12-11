import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type NativeSyntheticEvent, type TargetedEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { ChallengeCategory } from '@/services/teamChallenges';
import { ch } from '@/theme/colors';
import { Heavy } from './ChallengeSheet';
import { TypeBadge } from './TypeBadge';

const EASE = { duration: 150, easing: Easing.ease };
const R = 20;

/** Keyboard focus only (web `:focus-visible`); a tap or click must not draw the outline. */
function isFocusVisible(e: NativeSyntheticEvent<TargetedEvent>) {
  if (Platform.OS !== 'web') return true;
  const el = e.target as unknown as { matches?: (q: string) => boolean };
  return el.matches?.(':focus-visible') ?? false;
}

/**
 * "Start a challenge" square card: deep navy neumorphic on the page colour. 145° navy gradient (SVG, so it
 * works on web and native) under two shadow layers, raised and pressed, that crossfade in 150 ms; pressed
 * also scales to 0.98 (no scale with reduced motion). The badge is set into the card (inset shadow).
 */
export function StartCard({ type, label, small, onPress }: { type: ChallengeCategory; label: string; small: boolean; onPress: () => void }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  const [focus, setFocus] = useState(false);
  const scaleAnim = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - 0.02 * p.get() }] }));
  const raisedAnim = useAnimatedStyle(() => ({ opacity: 1 - p.get() }));
  const pressedAnim = useAnimatedStyle(() => ({ opacity: p.get() }));
  const press = (on: boolean) => p.set(withTiming(on ? 1 : 0, EASE));
  const gid = `start-${type}`;

  return (
    <Animated.View style={[styles.wrap, scaleAnim]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        onFocus={(e) => setFocus(isFocusVisible(e))}
        onBlur={() => setFocus(false)}
        accessibilityRole="button"
        accessibilityLabel={`Start a ${label} challenge`}
        style={[styles.card, small && styles.small, focus && styles.focus]}
      >
        <View pointerEvents="none" style={styles.layer}>
          <Svg width="100%" height="100%">
            <Defs>
              {/* CSS 145deg on a square: from (0.10, −0.07) to (0.90, 1.07). */}
              <LinearGradient id={gid} x1="0.1" y1="-0.07" x2="0.9" y2="1.07">
                <Stop offset="0" stopColor={ch.startTop} />
                <Stop offset="0.7" stopColor={ch.navy} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" rx={R} ry={R} fill={`url(#${gid})`} />
          </Svg>
        </View>
        {/* Shadow layers: outer drop + glow and the inner edge shades (above the gradient, under the content). */}
        <Animated.View pointerEvents="none" style={[styles.layer, styles.raised, raisedAnim]} />
        <Animated.View pointerEvents="none" style={[styles.layer, styles.pressed, pressedAnim]} />
        {/* Small phones (~320 pt, cards ≈ 65 px): a smaller badge and label so they fit the square. */}
        <TypeBadge type={type} ring={small ? 32 : 40} icon={small ? 16 : 20} stroke={2} fill={ch.navy} shadow={ch.startBadge} />
        <Heavy size={small ? 12 : 15} color={ch.white} numberOfLines={1} maxFontSizeMultiplier={1} style={small ? styles.labelSmall : styles.label}>
          {label}
        </Heavy>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Square: equal width (flex 1), height = width; wider screens: at most 110 px (row centres them).
  wrap: { flex: 1, minWidth: 0, maxWidth: 110, aspectRatio: 1 },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: R },
  raised: { boxShadow: ch.startRaised },
  pressed: { boxShadow: ch.startPressed },
  card: {
    flex: 1,
    borderRadius: R,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  small: { gap: 4, paddingVertical: 4 },
  label: { lineHeight: 18 },
  labelSmall: { lineHeight: 15 },
  focus: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: ch.neon, outlineOffset: 3 },
});
