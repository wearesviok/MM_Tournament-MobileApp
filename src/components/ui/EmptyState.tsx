import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '@/theme';
import { Button } from './Button';
import { Text } from './Text';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type EmptyStateProps = {
  kind?: 'empty' | 'error' | 'offline';
  title: string;
  body?: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  /** `inline` = compact, for a section inside a scrolling page. */
  size?: 'inline' | 'screen';
  style?: StyleProp<ViewStyle>;
};

const KIND: Record<NonNullable<EmptyStateProps['kind']>, { icon: IconName; fg: string; bg: string }> = {
  empty: { icon: 'football-outline', fg: colors.navy, bg: colors.navyTint },
  error: { icon: 'alert-circle-outline', fg: colors.danger, bg: colors.dangerTint },
  offline: { icon: 'cloud-offline-outline', fg: colors.warning, bg: colors.warningTint },
};

/** Used for empty, error and offline states everywhere. */
export function EmptyState({ kind = 'empty', title, body, icon, actionLabel, onAction, size = 'inline', style }: EmptyStateProps) {
  const k = KIND[kind];
  const screen = size === 'screen';
  return (
    <View
      style={[styles.wrap, screen ? styles.screen : styles.inline, style]}
      accessibilityRole={kind === 'empty' ? 'summary' : 'alert'}
    >
      <View style={[styles.icon, { backgroundColor: k.bg }, screen && styles.iconL]}>
        <Ionicons name={icon ?? k.icon} size={screen ? 32 : 24} color={k.fg} />
      </View>
      <Text variant={screen ? 'h2' : 'h3'} align="center">
        {title}
      </Text>
      {body ? (
        <Text variant="bodyS" color="textSecondary" align="center" style={styles.body}>
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" style={styles.action} icon={kind === 'empty' ? undefined : 'refresh'} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm },
  inline: {
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  screen: { flex: 1, justifyContent: 'center', padding: spacing.xxxl },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  iconL: { width: 72, height: 72, borderRadius: 36 },
  body: { maxWidth: 300 },
  action: { marginTop: spacing.sm, alignSelf: 'center' },
});
