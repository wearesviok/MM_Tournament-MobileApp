import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { touch } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

/** Section header: 19 pt display-bold title + optional "See all ›" (11 pt bold). */
export function SectionHeader({ title, onSeeAll, accessory }: { title: string; onSeeAll?: () => void; accessory?: ReactNode }) {
  const { t } = useT();
  return (
    <View style={styles.row}>
      <Text variant="sectionHeading" color="cardText" accessibilityRole="header" numberOfLines={1} style={styles.title} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      {accessory}
      {onSeeAll && (
        <PressableScale onPress={onSeeAll} accessibilityRole="link" accessibilityLabel={`${t('common.seeAll')}: ${title}`} style={styles.link} hitSlop={6}>
          <Text variant="microBold" color="cardText" style={styles.linkText} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {t('common.seeAll')} ›
          </Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, minWidth: 0 },
  link: { minHeight: touch.min - 12, justifyContent: 'center' },
  linkText: { fontSize: 11 },
});
