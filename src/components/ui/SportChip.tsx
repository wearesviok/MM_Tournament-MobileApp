import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Sport } from '@/data/types';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export const SPORT_CHIP = { size: 56, radius: 12, gap: 10 } as const;

/**
 * Sport chip on navy: 56 pt tile, 10 pt bold label below.
 * Unselected = lime at 16% + lime icon. Selected = solid lime, navy icon,
 * 2 pt navy + 2 pt white ring, lime label.
 */
export const SportChip = memo(function SportChip({
  sport,
  label,
  selected,
  hint,
  onPress,
}: {
  sport: Sport;
  label: string;
  selected: boolean;
  hint: string;
  onPress: (sport: Sport) => void;
}) {
  return (
    <PressableScale
      onPress={() => onPress(sport)}
      pressedScale={0.95}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={styles.wrap}
    >
      {/* white outer ring → navy inner ring → lime tile (rings only when selected) */}
      <View style={[styles.ringOuter, selected && styles.ringOuterOn]}>
        <View style={[styles.ringInner, selected && styles.ringInnerOn]}>
          <View style={[styles.tile, selected ? styles.tileOn : styles.tileOff]}>
            <SportIcon sport={sport} size={24} color={selected ? 'navy' : 'lime'} />
          </View>
        </View>
      </View>
      <Text variant="microBold" color={selected ? 'lime' : 'onNavy'} align="center" numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </PressableScale>
  );
});

const R = SPORT_CHIP.radius;
const styles = StyleSheet.create({
  wrap: { width: SPORT_CHIP.size + 8, alignItems: 'center', gap: 4 },
  ringOuter: { padding: 2, borderRadius: R + 4 },
  ringOuterOn: { backgroundColor: colors.onNavy },
  ringInner: { padding: 2, borderRadius: R + 2 },
  ringInnerOn: { backgroundColor: colors.navy },
  tile: { width: SPORT_CHIP.size - 8, height: SPORT_CHIP.size - 8, borderRadius: R, alignItems: 'center', justifyContent: 'center' },
  tileOff: { backgroundColor: 'rgba(215,255,0,0.16)' },
  tileOn: { backgroundColor: colors.lime },
});
