import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';
import { Text } from './Text';

/**
 * Scoreboard digits: each digit on its own lime tile (30×38, radius 8,
 * heavy deep-blue), optional wickets on a Blue Tint tile.
 * `single` renders the whole number on one tile (football goals).
 */
export const ScoreDigitTiles = memo(function ScoreDigitTiles({ value, wickets, single, label }: { value: string; wickets?: number; single?: boolean; label: string }) {
  const digits = single ? [value] : value.split('');
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {digits.map((d, i) => (
        <View key={i} style={[styles.tile, single && value.length > 1 && styles.wide]}>
          <Text variant="v2Digit" color="blueDeep" maxFontSizeMultiplier={1}>
            {d}
          </Text>
        </View>
      ))}
      {wickets !== undefined && (
        <View style={[styles.tile, styles.wicket]}>
          <Text variant="v2Wicket" color="blueDeep" maxFontSizeMultiplier={1}>
            {wickets}
          </Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3 },
  tile: { width: 30, height: 38, borderRadius: 8, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  wide: { width: 42 },
  wicket: { backgroundColor: colors.blueTint, marginLeft: 2 },
});
