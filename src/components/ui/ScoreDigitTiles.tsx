import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';
import { Text } from './Text';

/**
 * Scoreboard digits: each digit on its own lime tile (deep-blue Black
 * numerals), optional wickets on a Blue Tint tile. `tileW` lets the card
 * size the tiles so both sides fill the row; height = tileW × 1.25.
 * `single` renders the whole number on one tile (football goals).
 */
export const ScoreDigitTiles = memo(function ScoreDigitTiles({
  value,
  wickets,
  single,
  label,
  tileW = 30,
}: {
  value: string;
  wickets?: number;
  single?: boolean;
  label: string;
  tileW?: number;
}) {
  const digits = single ? [value] : value.split('');
  const size = { width: tileW, height: Math.round(tileW * 1.25) };
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {digits.map((d, i) => (
        <View key={i} style={[styles.tile, size, single && value.length > 1 && { width: tileW * 1.4 }]}>
          <Text variant="v2Digit" color="blueDeep" maxFontSizeMultiplier={1}>
            {d}
          </Text>
        </View>
      ))}
      {wickets !== undefined && (
        <View style={[styles.tile, size, styles.wicket]}>
          <Text variant="v2Wicket" color="blueDeep" maxFontSizeMultiplier={1}>
            {wickets}
          </Text>
        </View>
      )}
    </View>
  );
});

export const DIGIT_GAP = 4;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: DIGIT_GAP },
  tile: { borderRadius: 10, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  wicket: { backgroundColor: colors.blueTint },
});
