import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow } from '@/theme';
import { PressableScale } from './Pressable';

export type CardProps = {
  children: ReactNode;
  onPress?: () => void;
  /** `navy` = scoreboard surface. */
  tone?: 'light' | 'navy';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/** Rounded, softly shadowed surface. Pressable when `onPress` is set. */
export function Card({ children, onPress, tone = 'light', style, accessibilityLabel, accessibilityHint }: CardProps) {
  const s = [styles.base, tone === 'navy' ? styles.navy : styles.light, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <PressableScale
      onPress={onPress}
      style={s}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, overflow: 'hidden' },
  light: {
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    boxShadow: shadow.card,
  },
  navy: { backgroundColor: colors.navy, boxShadow: shadow.raised },
});
