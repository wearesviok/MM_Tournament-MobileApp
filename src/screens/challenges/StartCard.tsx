import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type GestureResponderEvent, type NativeSyntheticEvent, type TargetedEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { ChallengeCategory } from '@/services/teamChallenges';
import { ch } from '@/theme/colors';
import { Heavy } from './ChallengeSheet';
import { TypeBadge } from './TypeBadge';

const FILL = { duration: 200, easing: Easing.out(Easing.cubic) };
const CLEAR = { duration: 320, easing: Easing.inOut(Easing.quad) };
/** The lime stays this long after the finger lifts, so a quick tap still shows it. */
const HOLD_MS = 160;
/** Lime circle: covers the largest card (110) from any corner. */
const WAVE = 320;
const R = 20;

/** Keyboard focus only (web `:focus-visible`); a tap or click must not draw the outline. */
function isFocusVisible(e: NativeSyntheticEvent<TargetedEvent>) {
  if (Platform.OS !== 'web') return true;
  const el = e.target as unknown as { matches?: (q: string) => boolean };
  return el.matches?.(':focus-visible') ?? false;
}

/**
 * "Start a challenge" square card: deep navy neumorphic on the page colour. 145° navy gradient (SVG, so it
 * works on web and native) with a raised shadow. Pressed: lime spreads from the finger over the card, the icon and
 * label turn navy, and a lime glow shows around it (reduced motion: the lime only fades in). The badge is set into
 * the card (inset shadow).
 */
export function StartCard({ type, label, small, onPress }: { type: ChallengeCategory; label: string; small: boolean; onPress: () => void }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  const [focus, setFocus] = useState(false);
  const x = useSharedValue(55);
  const y = useSharedValue(55);
  const scaleAnim = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - 0.04 * p.get() }] }));
  const raisedAnim = useAnimatedStyle(() => ({ opacity: 1 - p.get() }));
  const pressedAnim = useAnimatedStyle(() => ({ opacity: p.get() }));
  const waveAnim = useAnimatedStyle(() => ({
    opacity: reduce ? p.get() : Math.min(1, p.get() * 4),
    transform: [{ translateX: x.get() - WAVE / 2 }, { translateY: y.get() - WAVE / 2 }, { scale: reduce ? 1 : p.get() }],
  }));
  const pressIn = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    // A key press has no place: from the middle.
    x.set(Number.isFinite(locationX) ? locationX : 55);
    y.set(Number.isFinite(locationY) ? locationY : 55);
    p.set(withTiming(1, FILL));
  };
  const pressOut = () => p.set(withSequence(withTiming(1, FILL), withDelay(HOLD_MS, withTiming(0, CLEAR))));
  const gid = `start-${type}`;

  return (
    <Animated.View style={[styles.wrap, scaleAnim]}>
      <Pressable
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        onFocus={(e) => setFocus(isFocusVisible(e))}
        onBlur={() => setFocus(false)}
        accessibilityRole="button"
        accessibilityLabel={`Start a ${label} challenge`}
        style={[styles.card, focus && styles.focus]}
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
        <Animated.View pointerEvents="none" style={[styles.layer, styles.glow, pressedAnim]} />
        <View pointerEvents="none" style={[styles.layer, styles.clip]}>
          <Animated.View style={[styles.wave, waveAnim]} />
        </View>
        {/* pointerEvents none: the touch place is then always measured from the card. */}
        <Animated.View pointerEvents="none" style={[styles.content, small && styles.small, raisedAnim]}>
          <Face type={type} label={label} small={small} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.layer, styles.content, small && styles.small, pressedAnim]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Face type={type} label={label} small={small} on />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** Icon and label; `on` = navy, for the lime card. Small phones (~320 pt, cards ≈ 65 px) get a smaller pair to fit the square. */
function Face({ type, label, small, on }: { type: ChallengeCategory; label: string; small: boolean; on?: boolean }) {
  return (
    <>
      <TypeBadge type={type} ring={small ? 32 : 40} icon={small ? 16 : 20} stroke={2} {...(on ? { color: ch.navy } : { fill: ch.navy, shadow: ch.startBadge })} />
      <Heavy size={small ? 12 : 15} color={on ? ch.navy : ch.white} numberOfLines={1} maxFontSizeMultiplier={1} style={small ? styles.labelSmall : styles.label}>
        {label}
      </Heavy>
    </>
  );
}

const styles = StyleSheet.create({
  // Square: equal width (flex 1), height = width; wider screens: at most 110 px (row centres them).
  wrap: { flex: 1, minWidth: 0, maxWidth: 110, aspectRatio: 1 },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: R },
  raised: { boxShadow: ch.startRaised },
  glow: { boxShadow: ch.startGlow },
  clip: { overflow: 'hidden' },
  wave: { position: 'absolute', left: 0, top: 0, width: WAVE, height: WAVE, borderRadius: WAVE / 2, backgroundColor: ch.neon },
  card: { flex: 1, borderRadius: R },
  content: {
    flex: 1,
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
