import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet } from 'react-native';
import type { Sport } from '@/data/types';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export const SPORT_TILE = { w: 64, h: 70, radius: 14, gap: 8 } as const;

type Props =
  | { kind: 'sport'; sport: Sport; label: string; selected: boolean; hint: string; onPress: (s: Sport) => void }
  | { kind: 'more'; label: string; hint: string; onPress: () => void };

/** v2 sport tile: 64×70 lime, deep-blue icon + label. Selected = blue tile, lime icon + label. */
export const SportTile = memo(function SportTile(p: Props) {
  const selected = p.kind === 'sport' && p.selected;
  return (
    <PressableScale
      onPress={() => (p.kind === 'sport' ? p.onPress(p.sport) : p.onPress())}
      pressedScale={0.95}
      accessibilityRole="button"
      accessibilityState={p.kind === 'sport' ? { selected } : undefined}
      accessibilityLabel={p.label}
      accessibilityHint={p.hint}
      style={[styles.tile, selected && styles.selected]}
    >
      {p.kind === 'sport' ? (
        <SportIcon sport={p.sport} size={24} color={selected ? 'lime' : 'blueDeep'} />
      ) : (
        <Ionicons name="grid-outline" size={22} color={colors.blueDeep} />
      )}
      <Text variant="v2SmallBold" color={selected ? 'lime' : 'blueDeep'} align="center" numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {p.label}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  tile: {
    width: SPORT_TILE.w,
    height: SPORT_TILE.h,
    borderRadius: SPORT_TILE.radius,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 3,
  },
  selected: { backgroundColor: colors.blue },
});
