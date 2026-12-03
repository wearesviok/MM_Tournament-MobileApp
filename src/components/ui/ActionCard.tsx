import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

type MCI = ComponentProps<typeof MaterialCommunityIcons>['name'];
export const ACTION_CARD_H = 132;
const MAXF = 1.15; // fixed-height card: cap scaling so large system fonts never clip

/**
 * v2 action card (108 pt): blue icon tile with lime glyph, lime arrow circle,
 * heavy Ink title (1 line), Muted 2-line description.
 */
export const ActionCard = memo(function ActionCard({
  title,
  description,
  icon,
  width,
  hint,
  onPress,
}: {
  title: string;
  description: string;
  icon: MCI;
  width: number;
  hint?: string;
  onPress: () => void;
}) {
  return (
    <PressableScale onPress={onPress} pressedScale={0.97} accessibilityRole="button" accessibilityLabel={`${title}. ${description}`} accessibilityHint={hint} style={[styles.card, { width }]}>
      <View style={styles.top}>
        <View style={styles.iconTile}>
          <MaterialCommunityIcons name={icon} size={22} color={colors.lime} />
        </View>
        <View style={styles.arrow}>
          <MaterialCommunityIcons name="arrow-top-right" size={17} color={colors.blueDeep} />
        </View>
      </View>
      <Text variant="v2CardTitle" color="ink" numberOfLines={1} style={styles.title} maxFontSizeMultiplier={MAXF}>
        {title}
      </Text>
      <Text variant="v2Small" color="muted" numberOfLines={2} style={styles.desc} maxFontSizeMultiplier={MAXF}>
        {description}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: { height: ACTION_CARD_H, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 14 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  iconTile: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 10 },
  desc: { width: '88%', marginTop: 3 },
});
