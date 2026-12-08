import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { touch } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

/** v2 section header: 15 pt heavy Ink title (+ accessory) · 11 pt bold blue link ("See all ›"). */
export function SectionHeader({ title, accessory, link, onLink, onDark }: { title: string; accessory?: ReactNode; link?: string; onLink?: () => void; /** Light text for dark screens. */ onDark?: boolean }) {
  return (
    <View style={styles.row}>
      <Text variant="v2Section" color={onDark ? 'onBlue' : 'ink'} accessibilityRole="header" numberOfLines={1} style={styles.title} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      {accessory}
      <View style={styles.flex} />
      {link && onLink && (
        <PressableScale onPress={onLink} accessibilityRole="link" accessibilityLabel={`${link}: ${title}`} style={styles.link} hitSlop={4}>
          <Text variant="v2BodyBold" color={onDark ? 'lime' : 'blue'} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {link} ›
          </Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touch.min },
  title: { flexShrink: 1 },
  flex: { flex: 1 },
  link: { minHeight: touch.min, justifyContent: 'center', paddingLeft: 8 },
});
