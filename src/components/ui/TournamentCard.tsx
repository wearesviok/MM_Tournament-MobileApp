import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SportArt } from '@/components/brand/SportArt';
import { groundById, type Tournament } from '@/data';
import { useT, type TKey } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { formatDateRange, formatINR } from '@/utils/format';
import { Card } from './Card';
import { Text } from './Text';

export type TournamentCardProps = {
  tournament: Tournament;
  onPress?: () => void;
  /** `full` = banner card (carousels, lists). `compact` = row (Near You). */
  variant?: 'full' | 'compact';
  distanceKm?: number;
  style?: StyleProp<ViewStyle>;
};

const FEE_UNIT: Record<Tournament['feeUnit'], TKey> = {
  team: 'common.perTeam',
  player: 'common.perPlayer',
  pair: 'common.perPair',
};

export function TournamentCard({ tournament: tr, onPress, variant = 'full', distanceKm, style }: TournamentCardProps) {
  const { t, lang } = useT();
  const ground = groundById(tr.groundId);
  const left = Math.max(0, tr.slotsTotal - tr.slotsFilled);
  const fillPct = tr.slotsTotal ? tr.slotsFilled / tr.slotsTotal : 1;
  const almostFull = left > 0 && left / tr.slotsTotal <= 0.2;
  const fee = tr.entryFee === 0 ? t('common.free') : formatINR(tr.entryFee);
  const dates = formatDateRange(tr.startDate, tr.endDate, lang);
  const slotsText = left === 0 ? t('common.full') : t('common.slotsLeft', { n: left });
  const a11y = `${tr.name}. ${t(`sports.${tr.sport}`)}, ${tr.ageGroup}. ${dates}. ${ground?.name ?? tr.area}. ${fee}. ${slotsText}.${tr.isMeraMaidaanRun ? ` ${t('common.mmRun')}.` : ''}`;

  if (variant === 'compact') {
    return (
      <Card onPress={onPress} style={[styles.compact, style]} accessibilityLabel={a11y}>
        <SportArt sport={tr.sport} style={styles.compactArt} iconSize={26} seed={tr.name.length} />
        <View style={styles.compactBody}>
          <Text variant="h3" numberOfLines={1}>
            {tr.name}
          </Text>
          <Text variant="bodyS" color="textSecondary" numberOfLines={1}>
            {dates} · {tr.area}
            {distanceKm !== undefined ? ` · ${t('common.km', { n: distanceKm })}` : ''}
          </Text>
          <View style={styles.compactMeta}>
            <AgeTag label={tr.ageGroup === 'Open' ? t('ageGroup.open') : tr.ageGroup} />
            <Text variant="bodySStrong">{fee}</Text>
            <Text variant="caption" color={left === 0 ? 'textMuted' : almostFull ? 'warning' : 'success'}>
              {slotsText}
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>
    );
  }

  return (
    <Card onPress={onPress} style={[styles.card, style]} accessibilityLabel={a11y} accessibilityHint="Opens tournament details">
      <View>
        <SportArt sport={tr.sport} style={styles.banner} seed={tr.name.length} />
        <View style={styles.badges}>
          {tr.isMeraMaidaanRun && (
            <View style={styles.mmBadge}>
              <Ionicons name="shield-checkmark" size={12} color={colors.navy} />
              <Text variant="caption" color="onLime">
                {t('common.mmRun')}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.bannerTags}>
          <BannerTag label={tr.ageGroup === 'Open' ? t('ageGroup.open') : tr.ageGroup} />
          <BannerTag label={t(`ageGroup.${tr.participation}`)} />
        </View>
      </View>

      <View style={styles.body}>
        <Text variant="overline" color="textSecondary">
          {t(`sports.${tr.sport}`)}
        </Text>
        <Text variant="h3" numberOfLines={2} style={styles.title}>
          {tr.name}
        </Text>
        <InfoRow icon="calendar-outline" text={dates} />
        <InfoRow icon="location-outline" text={ground ? `${ground.name}, ${ground.area}` : tr.area} />

        <View style={styles.footer}>
          <View>
            <Text variant="h3">{fee}</Text>
            {tr.entryFee > 0 && (
              <Text variant="caption" color="textMuted">
                {t(FEE_UNIT[tr.feeUnit])}
              </Text>
            )}
          </View>
          <View style={styles.slots}>
            <Text variant="caption" color={left === 0 ? 'textMuted' : almostFull ? 'warning' : 'success'} align="right">
              {slotsText}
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
      <Text variant="bodyS" color="textSecondary" numberOfLines={1} style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

function BannerTag({ label }: { label: string }) {
  return (
    <View style={styles.bannerTag}>
      <Text variant="caption" color="onNavy">
        {label}
      </Text>
    </View>
  );
}

function AgeTag({ label }: { label: string }) {
  return (
    <View style={styles.ageTag}>
      <Text variant="caption" color="navy">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 272 },
  banner: { height: 112 },
  badges: { position: 'absolute', top: spacing.md, left: spacing.md, flexDirection: 'row' },
  mmBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    height: 24,
  },
  bannerTags: { position: 'absolute', top: spacing.md, right: spacing.md, flexDirection: 'row', gap: 6 },
  bannerTag: {
    backgroundColor: 'rgba(7,27,73,0.72)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    height: 24,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  body: { padding: spacing.lg, gap: 6 },
  title: { minHeight: 44, marginBottom: 2 },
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
  compact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  compactArt: { width: 64, height: 64, borderRadius: radius.md },
  compactBody: { flex: 1, minWidth: 0, gap: 3 },
  compactMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
  ageTag: { backgroundColor: colors.navyTint, borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 1 },
});
