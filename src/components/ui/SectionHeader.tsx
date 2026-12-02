import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { colors, gutter, spacing, touch } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

export function SectionHeader({ title, onSeeAll, accessory }: { title: string; onSeeAll?: () => void; accessory?: ReactNode }) {
  const { t } = useT();
  return (
    <View style={styles.row}>
      <View style={styles.titleRow}>
        <Text variant="h2" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {accessory}
      </View>
      {onSeeAll && (
        <PressableScale onPress={onSeeAll} accessibilityRole="link" accessibilityLabel={`${t('common.seeAll')}: ${title}`} style={styles.link} hitSlop={4}>
          <Text variant="bodySStrong" color="navy">
            {t('common.seeAll')}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.navy} />
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: gutter, marginBottom: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, minWidth: 0 },
  title: { flexShrink: 1 },
  link: { flexDirection: 'row', alignItems: 'center', minHeight: touch.min, gap: 2 },
});
