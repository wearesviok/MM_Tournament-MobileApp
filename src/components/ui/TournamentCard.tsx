import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { groundById, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { feeLabel, spotsLabel } from '@/utils/labels';
import { PressableScale } from './Pressable';
import { Text } from './Text';

const MAXF = 1.3;

/**
 * v2 upcoming-tournament card: blue date block (lime month/day) · name ·
 * "Sport · Venue" · "₹2,500 / team · 4 spots left" · lime arrow circle.
 */
export const TournamentCard = memo(function TournamentCard({ tournament: tr, onPress }: { tournament: Tournament; onPress: (id: string) => void }) {
  const { t } = useT();
  const d = new Date(tr.startDate);
  const month = d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase();
  const venue = groundById(tr.groundId)?.name ?? tr.area;
  const where = `${t(`sports.${tr.sport}`)} · ${venue}`;
  const money = `${feeLabel(t, tr)} · ${spotsLabel(t, tr).text}`;
  return (
    <PressableScale
      onPress={() => onPress(tr.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${tr.name}. ${d.getDate()} ${month}. ${where}. ${money}.`}
      accessibilityHint="Opens tournament details"
      style={styles.card}
    >
      <View style={styles.date} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="v2SmallBold" color="lime" style={styles.month} maxFontSizeMultiplier={1}>
          {month}
        </Text>
        <Text variant="v2Day" color="lime" maxFontSizeMultiplier={1}>
          {d.getDate()}
        </Text>
      </View>
      <View style={styles.body}>
        <Text variant="v2Name" color="ink" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {tr.name}
        </Text>
        <Text variant="v2Meta" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {where}
        </Text>
        <Text variant="v2Meta" color="ink" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {money}
        </Text>
      </View>
      <View style={styles.arrow}>
        <MaterialCommunityIcons name="arrow-top-right" size={18} color={colors.blueDeep} />
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    marginBottom: 8,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  date: { width: 50, height: 56, borderRadius: 12, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 9, lineHeight: 11 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  arrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
});
