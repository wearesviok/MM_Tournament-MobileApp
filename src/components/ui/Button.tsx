import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, spacing, touch, type ColorToken } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

type Variant =
  | 'primary' // lime fill, navy text: THE call to action (max one per view)
  | 'secondary' // navy outline on white
  | 'navy' // navy fill, white text
  | 'ghost' // text only, navy
  | 'onNavy'; // white outline on navy surfaces

type IconName = ComponentProps<typeof Ionicons>['name'];

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
};

const V: Record<Variant, { bg: string; border: string; text: ColorToken }> = {
  primary: { bg: colors.lime, border: colors.lime, text: 'onLime' },
  secondary: { bg: colors.surface, border: colors.navy, text: 'navy' },
  navy: { bg: colors.navy, border: colors.navy, text: 'onNavy' },
  ghost: { bg: 'transparent', border: 'transparent', text: 'navy' },
  onNavy: { bg: 'transparent', border: 'rgba(255,255,255,0.4)', text: 'onNavy' },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading,
  disabled,
  fullWidth,
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const v = V[variant];
  const isDisabled = disabled || loading;
  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      hitSlop={size === 'sm' ? 4 : 0}
      style={[
        styles.base,
        size === 'md' ? styles.md : styles.sm,
        { backgroundColor: v.bg, borderColor: v.border },
        variant === 'primary' && { boxShadow: shadow.limeGlow },
        variant === 'ghost' && styles.ghost,
        fullWidth && styles.full,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[v.text]} />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={size === 'md' ? 20 : 18} color={colors[v.text]} />}
          <Text variant={size === 'md' ? 'button' : 'buttonS'} color={v.text} numberOfLines={1}>
            {label}
          </Text>
          {iconRight && <Ionicons name={iconRight} size={size === 'md' ? 20 : 18} color={colors[v.text]} />}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touch.min,
    alignSelf: 'flex-start',
  },
  md: { height: 54, paddingHorizontal: spacing.xxl },
  sm: { height: touch.min, paddingHorizontal: spacing.lg },
  ghost: { paddingHorizontal: spacing.md },
  full: { alignSelf: 'stretch' },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
