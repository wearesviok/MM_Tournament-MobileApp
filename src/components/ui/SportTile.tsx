import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet } from 'react-native';
import type { Sport } from '@/data/types';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export const SPORT_TILE = { h: 88, radius: 18, gap: 10 } as const;
/** ~4.3 tiles visible so the row reads as scrollable (mockup shows 4 across). */
export const sportTileWidth = (screenW: number) => Math.floor((screenW - 14 - 4 * SPORT_TILE.gap) / 4.3);

type Props =
  | { kind: 'sport'; width: number; sport: Sport; label: string; selected: boolean; hint: string; onPress: (s: Sport) => void }
  | { kind: 'more'; width: number; label: string; hint: string; onPress: () => void };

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
      style={[styles.tile, { width: p.width }, selected && styles.selected]}
    >
      {p.kind === 'sport' ? (
        <SportIcon sport={p.sport} size={30} color={selected ? 'lime' : 'blueDeep'} />
      ) : (
        <Ionicons name="grid-outline" size={28} color={colors.blueDeep} />
      )}
      <Text variant="v2BodyBold" color={selected ? 'lime' : 'blueDeep'} align="center" numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {p.label}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  tile: {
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
