import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useSession } from '@/state/session';
import { colors, gutter, radius, spacing, touch } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

export type HeaderProps = {
  /** Left slot (e.g. location picker). Defaults to `title`. */
  leading?: ReactNode;
  title?: string;
  /** Extra right-side actions, shown before the guest chip. */
  trailing?: ReactNode;
  /** Content rendered inside the navy header, below the top row. */
  children?: ReactNode;
  /** Round the bottom corners (used on Home). */
  rounded?: boolean;
};

/** Navy app header. Carries the Guest chip while browsing as a guest. */
export function Header({ leading, title, trailing, children, rounded }: HeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + spacing.sm }, rounded && styles.rounded]}>
      <View style={styles.row}>
        <View style={styles.leading}>
          {leading ?? (
            <Text variant="h2" color="onNavy" accessibilityRole="header" numberOfLines={1}>
              {title}
            </Text>
          )}
        </View>
        <View style={styles.trailing}>
          {trailing}
          <GuestChip />
        </View>
      </View>
      {children}
    </View>
  );
}

export function GuestChip() {
  const { isGuest } = useSession();
  const { t } = useT();
  if (!isGuest) return null;
  return (
    <View style={styles.guest} accessibilityLabel={`${t('common.guest')} mode`}>
      <Ionicons name="person-outline" size={12} color={colors.onNavy} />
      <Text variant="caption" color="onNavy">
        {t('common.guest')}
      </Text>
    </View>
  );
}


const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.navy, paddingHorizontal: gutter, paddingBottom: spacing.lg },
  rounded: { borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: touch.min, gap: spacing.md },
  leading: { flex: 1, minWidth: 0 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  guest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
});
