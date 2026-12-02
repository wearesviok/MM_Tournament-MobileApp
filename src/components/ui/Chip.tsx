import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Sport } from '@/data/types';
import { colors, radius, spacing } from '@/theme';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  sport?: Sport;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** `onNavy` for chips placed on a navy header. */
  tone?: 'light' | 'onNavy';
};

/** Filter / selection chip. Selected = lime fill + navy text; others = white with a light grey outline. */
export function Chip({ label, selected, onPress, sport, icon, tone = 'light' }: ChipProps) {
  const onNavy = tone === 'onNavy';
  const fg = selected ? 'onLime' : onNavy ? 'onNavy' : 'text';
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[
        styles.base,
        onNavy ? styles.onNavy : styles.light,
        selected && (onNavy ? styles.selectedOnNavy : styles.selected),
      ]}
    >
      <View style={styles.row}>
        {sport && <SportIcon sport={sport} size={18} color={fg} />}
        {icon && <Ionicons name={icon} size={16} color={colors[fg]} />}
        <Text variant="bodySStrong" color={fg} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  light: { backgroundColor: colors.surface, borderColor: colors.border },
  onNavy: { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.16)' },
  selected: { backgroundColor: colors.lime, borderColor: colors.lime },
  selectedOnNavy: { backgroundColor: colors.lime, borderColor: colors.lime },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
});

// Touch target: chips are 40pt tall + 4pt vertical hitSlop each side = 48pt (≥ 44).
