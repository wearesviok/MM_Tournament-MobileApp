import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Tournament } from '@/data/types';
import { useT } from '@/i18n';
import { colors, type ColorToken } from '@/theme';
import { feeLabel, spotsLabel } from '@/utils/labels';
import { PressableScale } from './Pressable';
import { Text } from './Text';

export type TournamentStatus = 'open' | 'filling' | 'closed';

export function tournamentStatus(tr: Tournament): TournamentStatus {
  const left = Math.max(0, tr.slotsTotal - tr.slotsFilled);
  if (tr.status !== 'registration-open' || left === 0) return 'closed';
  return left / tr.slotsTotal <= 0.25 ? 'filling' : 'open';
}

const PILL: Record<TournamentStatus, { bg: string; fg: ColorToken }> = {
  open: { bg: colors.statusOpenBg, fg: 'statusOpen' },
  filling: { bg: colors.statusFillingBg, fg: 'statusFilling' },
  closed: { bg: colors.surfaceMuted, fg: 'cardTextMuted' },
};
const MAXF = 1.3;

/**
 * Upcoming-tournament row: navy date block (lime month/day) · name ·
 * "Sport · Location" · "₹299 / player · 6 spots left" · status pill.
 */
export const TournamentRow = memo(function TournamentRow({ tournament: tr, onPress }: { tournament: Tournament; onPress: (id: string) => void }) {
  const { t } = useT();
  const d = new Date(tr.startDate);
  const month = d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase();
  const fee = feeLabel(t, tr);
  const spots = spotsLabel(t, tr);
  const status = tournamentStatus(tr);
  const statusText = status === 'open' ? t('home.statusOpen') : status === 'filling' ? t('home.statusFilling') : t('home.statusClosed');
  const where = `${t(`sports.${tr.sport}`)} · ${tr.area}`;
  return (
    <PressableScale
      onPress={() => onPress(tr.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${tr.name}. ${d.getDate()} ${month}. ${where}. ${fee}. ${spots.text}. ${statusText}.`}
      accessibilityHint="Opens tournament details"
      style={styles.row}
    >
      <View style={styles.date} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="microBold" color="lime" style={styles.month} maxFontSizeMultiplier={1}>
          {month}
        </Text>
        <Text variant="h2" color="lime" style={styles.day} maxFontSizeMultiplier={1}>
          {d.getDate()}
        </Text>
      </View>
      <View style={styles.body}>
        <Text variant="bodySStrong" color="cardText" numberOfLines={1} style={styles.name} maxFontSizeMultiplier={MAXF}>
          {tr.name}
        </Text>
        <Text variant="caption" color="cardTextMuted" numberOfLines={1} style={styles.small} maxFontSizeMultiplier={MAXF}>
          {where}
        </Text>
        <Text variant="caption" color="cardTextSecondary" numberOfLines={1} style={styles.small} maxFontSizeMultiplier={MAXF}>
          {fee} · {spots.text}
        </Text>
      </View>
      <View style={[styles.pill, { backgroundColor: PILL[status].bg }]}>
        <Text variant="microBold" color={PILL[status].fg} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {statusText}
        </Text>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    marginBottom: 8,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  date: { width: 40, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.navy, alignItems: 'center' },
  month: { fontSize: 9, lineHeight: 11 },
  day: { fontSize: 18, lineHeight: 20 },
  body: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontSize: 13, lineHeight: 17 },
  small: { fontSize: 10.5, lineHeight: 13 },
  pill: { borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3 },
});
