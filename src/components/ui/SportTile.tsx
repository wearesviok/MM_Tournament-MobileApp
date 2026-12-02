import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Sport } from '@/data/types';
import { colors, spacing } from '@/theme';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export const SPORT_TILE = { size: 56, radius: 10, gap: 10 } as const;

/**
 * Lime sport tile for the navy Home section: 56 pt square, navy icon,
 * 10 pt white label below. Selected = 2 pt white border + lime label.
 */
export const SportTile = memo(function SportTile({
  sport,
  label,
  selected,
  onPress,
}: {
  sport: Sport;
  label: string;
  selected: boolean;
  onPress: (sport: Sport) => void;
}) {
  return (
    <PressableScale
      onPress={() => onPress(sport)}
      pressedScale={0.95}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      accessibilityHint={selected ? 'Clears the sport filter' : 'Filters live matches by this sport'}
      style={styles.wrap}
    >
      <View style={[styles.tile, selected && styles.selected]}>
        <SportIcon sport={sport} size={26} color="navy" />
      </View>
      <Text variant="tileLabel" color={selected ? 'lime' : 'onNavy'} align="center" numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  wrap: { width: SPORT_TILE.size, alignItems: 'center', gap: spacing.xs },
  tile: {
    width: SPORT_TILE.size,
    height: SPORT_TILE.size,
    borderRadius: SPORT_TILE.radius,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderWidth: 2, borderColor: colors.onNavy },
});
