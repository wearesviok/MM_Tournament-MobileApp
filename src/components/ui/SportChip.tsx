import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Sport } from '@/data/types';
import { colors, radius, spacing } from '@/theme';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export type SportChipProps = {
  label: string;
  /** Sport icon; omit for the "All" chip (grid icon) or pass `icon`. */
  sport?: Sport;
  icon?: 'apps' | 'grid';
  selected?: boolean;
  onPress: () => void;
  accessibilityHint?: string;
};

/**
 * Sport category chip for navy surfaces: 56 pt rounded-square icon tile with
 * the label below. Selected = lime tile + navy icon + lime label.
 */
export const SportChip = memo(function SportChip({ label, sport, icon, selected, onPress, accessibilityHint }: SportChipProps) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={styles.wrap}
      pressedScale={0.95}
    >
      <View style={[styles.tile, selected && styles.tileOn]}>
        {sport ? (
          <SportIcon sport={sport} size={26} color={selected ? 'navy' : 'onNavy'} />
        ) : (
          <Ionicons name={icon === 'grid' ? 'grid-outline' : 'apps'} size={24} color={selected ? colors.navy : colors.onNavy} />
        )}
      </View>
      <Text variant="caption" color={selected ? 'lime' : 'onNavy'} align="center" numberOfLines={2} style={styles.label}>
        {label}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  wrap: { width: 68, alignItems: 'center', gap: spacing.xs + 2 },
  tile: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileOn: { backgroundColor: colors.lime },
  label: { width: 68 },
});
