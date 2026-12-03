import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { Text } from './Text';

/** DEV-only marker for `isSample` data: 9 pt, 1 pt sample border, radius 4. */
export function SampleTag() {
  const { t } = useT();
  return (
    <View style={styles.tag}>
      <Text variant="v2Small" color="muted" style={styles.text} maxFontSizeMultiplier={1} numberOfLines={1}>
        {t('home.sample')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { borderWidth: 1, borderColor: colors.sampleBorder, borderRadius: 4, paddingHorizontal: 3 },
  text: { fontSize: 9, lineHeight: 11 },
});
