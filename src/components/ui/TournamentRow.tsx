import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Tournament } from '@/data/types';
import { useT } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { feeLabel, spotsLabel } from '@/utils/labels';
import { PressableScale } from './Pressable';
import { Text } from './Text';

export type TournamentStatus = 'open' | 'filling' | 'closed';

export function tournamentStatus(tr: Tournament): TournamentStatus {
  const left = Math.max(0, tr.slotsTotal - tr.slotsFilled);
  if (tr.status !== 'registration-open' || left === 0) return 'closed';
  return left / tr.slotsTotal <= 0.25 ? 'filling' : 'open';
}

const PILL: Record<TournamentStatus, { bg: string; fg: 'success' | 'warning' | 'textSecondary' }> = {
  open: { bg: colors.successTint, fg: 'success' },
  filling: { bg: colors.warningTint, fg: 'warning' },
  closed: { bg: colors.surfaceMuted, fg: 'textSecondary' },
};

/**
 * Upcoming-tournament row: navy date block (lime month/day) · name ·
 * sport + area · fee with unit · spots left · status pill.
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
      <View style={styles.date} accessibilityElementsHidden>
        <Text variant="overline" color="lime">
          {month}
        </Text>
        <Text variant="scoreM" color="lime">
          {d.getDate()}
        </Text>
      </View>
      <View style={styles.body}>
        <Text variant="h3" numberOfLines={2}>
          {tr.name}
        </Text>
        <Text variant="bodyS" color="textSecondary" numberOfLines={1}>
          {where}
        </Text>
        <View style={styles.meta}>
          <Text variant="bodySStrong" numberOfLines={1}>
            {fee}
          </Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            · {spots.text}
          </Text>
        </View>
      </View>
      <View style={[styles.pill, { backgroundColor: PILL[status].bg }]}>
        <Text variant="caption" color={PILL[status].fg} numberOfLines={1}>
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
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  date: { width: 52, height: 60, borderRadius: radius.md, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 4 },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
});
