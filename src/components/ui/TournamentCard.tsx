import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SportArt } from '@/components/brand/SportArt';
import { groundById, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { ageLabel, entryLabel, feeLabel, shortDateRange, spotsLabel } from '@/utils/labels';
import { Card } from './Card';
import { Text } from './Text';

export type TournamentCardProps = {
  tournament: Tournament;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Banner tournament card (discovery lists, details). For compact lists such
 * as Home, use `TournamentRow`.
 */
export function TournamentCard({ tournament: tr, onPress, style }: TournamentCardProps) {
  const { t } = useT();
  const ground = groundById(tr.groundId);
  const spots = spotsLabel(t, tr);
  const fillPct = tr.slotsTotal ? tr.slotsFilled / tr.slotsTotal : 1;
  const almostFull = spots.left > 0 && spots.left / tr.slotsTotal <= 0.2;
  const fee = feeLabel(t, tr);
  const dates = shortDateRange(tr.startDate, tr.endDate);
  const tags = [entryLabel(t, tr.participation), ageLabel(t, tr.ageGroup)];
  const a11y = `${tr.name}. ${t(`sports.${tr.sport}`)}. ${tags.join(', ')}. ${dates}. ${ground?.name ?? tr.area}. ${fee}. ${spots.text}.${tr.isMeraMaidaanRun ? ` ${t('labels.mmRun')}.` : ''}`;

  return (
    <Card onPress={onPress} style={[styles.card, style]} accessibilityLabel={a11y} accessibilityHint="Opens tournament details">
      <View>
        <SportArt sport={tr.sport} style={styles.banner} seed={tr.name.length} />
        {tr.isMeraMaidaanRun && (
          <View style={styles.mmBadge}>
            <Ionicons name="shield-checkmark" size={12} color={colors.navy} />
            <Text variant="caption" color="navy">
              {t('labels.mmRun')}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <Text variant="overline" color="textSecondary">
          {t(`sports.${tr.sport}`)}
        </Text>
        <Text variant="h3" numberOfLines={2}>
          {tr.name}
        </Text>
        <InfoRow icon="calendar-outline" text={dates} />
        <InfoRow icon="location-outline" text={ground ? `${ground.name}, ${ground.area}` : tr.area} />
        <Text variant="caption" color="textSecondary">
          {tags.join(' · ')}
        </Text>
        <View style={styles.footer}>
          <Text variant="bodyStrong">{fee}</Text>
          <View style={styles.slots}>
            <Text variant="caption" color={spots.left === 0 ? 'textMuted' : almostFull ? 'warning' : 'success'} align="right">
              {spots.text}
            </Text>
            <View style={styles.track} accessibilityElementsHidden>
              <View style={[styles.fill, { width: `${Math.round(fillPct * 100)}%` }, almostFull && styles.fillWarn]} />
            </View>
          </View>
        </View>
      </View>
    </Card>
  );
}

function InfoRow({ icon, text }: { icon: 'calendar-outline' | 'location-outline'; text: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={14} color={colors.textSecondary} />
      <Text variant="bodyS" color="textSecondary" numberOfLines={2} style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 272 },
  banner: { height: 112 },
  mmBadge: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    height: 24,
  },
  body: { padding: spacing.lg, gap: 6 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.lg,
  },
  slots: { flex: 1, alignItems: 'flex-end', gap: 6, maxWidth: 120 },
  track: { height: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.navy, borderRadius: 3 },
  fillWarn: { backgroundColor: colors.warning },
});
