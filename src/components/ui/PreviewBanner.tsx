import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useT } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { Text } from './Text';

/**
 * "DESIGN PREVIEW" label. Mandatory on fake login / OTP / registration
 * screens in phase 1 so nobody mistakes them for real auth.
 */
export function PreviewBanner({ style, compact }: { style?: StyleProp<ViewStyle>; compact?: boolean }) {
  const { t } = useT();
  return (
    <View style={[styles.wrap, style]} accessibilityRole="text" accessibilityLabel={`${t('common.previewLabel')}. ${t('common.previewBody')}`}>
      <View style={styles.tag}>
        <Text variant="overline" color="onLime">
          {t('common.previewLabel')}
        </Text>
      </View>
      {!compact && (
        <Text variant="caption" color="onNavySecondary" numberOfLines={1} style={styles.flex}>
          {t('common.previewBody')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.navy,
    borderRadius: radius.pill,
    paddingLeft: 4,
    paddingRight: spacing.md,
    height: 30,
    alignSelf: 'flex-start',
  },
  tag: { backgroundColor: colors.lime, borderRadius: radius.pill, paddingHorizontal: spacing.sm, height: 22, justifyContent: 'center' },
  flex: { flexShrink: 1 },
});
