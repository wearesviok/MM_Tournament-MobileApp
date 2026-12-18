import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { groundById, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { formatINR } from '@/utils/format';
import { shortDateRange } from '@/utils/labels';
import { PhotoBackdrop, SPORT_PHOTO } from './PhotoBackdrop';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export const TOURNAMENT_CARD_H = 330;
const MAXF = 1.2;

type Status = 'open' | 'filling' | 'closed';
function statusOf(tr: Tournament): Status {
  const left = Math.max(0, tr.slotsTotal - tr.slotsFilled);
  if (tr.status !== 'registration-open' || left === 0) return 'closed';
  return left / tr.slotsTotal <= 0.25 ? 'filling' : 'open';
}

/** First rupee amount in the prize list, e.g. "Winner ₹50,000 + trophy" → "₹50,000". */
const prizeAmount = (tr: Tournament) => tr.prizes.join(' ').match(/₹[\d,]+/)?.[0];

/**
 * Upcoming tournament (reference: featured photo card): sport chip + status
 * pill on the photo; eyebrow, title, date and venue; then an Entry | Prize |
 * spots panel. Whole card opens Tournament Detail.
 */
export const TournamentCard = memo(function TournamentCard({ tournament: tr, width, onPress }: { tournament: Tournament; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
  const venue = tr.venueName ?? groundById(tr.groundId)?.name ?? tr.area;
  const status = statusOf(tr);
  const statusText = status === 'open' ? t('home.statusOpen') : status === 'filling' ? t('home.statusFilling') : t('home.statusClosed');
  const eyebrow = `${tr.isMeraMaidaanRun ? t('home.eyebrowMM') : t('home.eyebrowClub')} · ${statusText}`;
  const dates = shortDateRange(tr.startDate, tr.endDate);
  const entry = tr.entryFee === 0 ? t('home.free') : formatINR(tr.entryFee);
  const prize = prizeAmount(tr);
  const spots = `${tr.slotsFilled}/${tr.slotsTotal}`;
  // ~320 pt phones: tighter panel so Entry, Prize and the spots pill all fit inside the white panel.
  const narrow = width < 300;
  return (
    <PressableScale
      onPress={() => onPress(tr.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${tr.name}. ${t(`sports.${tr.sport}`)}. ${eyebrow}. ${dates}. ${venue}. ${t('home.entry')} ${entry}${prize ? `. ${t('home.prize')} ${prize}` : ''}. ${t('home.spotsFilled', { n: spots })}.`}
      accessibilityHint="Opens tournament details"
      style={[styles.card, { width }]}
    >
      <PhotoBackdrop photo={SPORT_PHOTO[tr.sport]} stops={[0.15, 0.3, 0.95]} leftShade={0.35} />
      <View style={styles.content}>
        <View style={styles.top}>
          <View style={styles.sportChip}>
            <SportIcon sport={tr.sport} size={16} color="ink" />
            <Text variant="v2BodyBold" color="ink" numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {t(`sports.${tr.sport}`)}
            </Text>
          </View>
          {/* Narrow cards (~320 pt phones): the status already reads in the eyebrow, so the pill is dropped rather than cut off. */}
          {width >= 280 && (
            <View style={styles.statusPill}>
              <View style={styles.dot} />
              <Text variant="v2SmallBold" color="onBlue" numberOfLines={1} style={[styles.caps, styles.flexShrink]} maxFontSizeMultiplier={1.1}>
                {statusText.toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.flex} />

        <Text variant="v2SmallBold" color="lime" numberOfLines={1} style={styles.caps} maxFontSizeMultiplier={MAXF}>
          {eyebrow.toUpperCase()}
        </Text>
        <Text variant="liveTitle" color="onBlue" numberOfLines={2} style={styles.title} maxFontSizeMultiplier={MAXF}>
          {tr.name}
        </Text>
        <View style={styles.meta}>
          <Ionicons name="calendar-outline" size={15} color={colors.lime} />
          <Text variant="v2BodyBold" color="onBlue" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
            {dates}
          </Text>
          <Ionicons name="location-outline" size={15} color={colors.lime} style={styles.metaGap} />
          <Text variant="v2BodyBold" color="onBlue" numberOfLines={1} style={styles.flexShrink} maxFontSizeMultiplier={MAXF}>
            {venue}
          </Text>
        </View>

        <View style={[styles.panel, narrow && styles.panelNarrow]}>
          <View style={styles.stat}>
            <Text variant="v2SmallBold" color="blue" style={styles.caps} maxFontSizeMultiplier={1.1}>
              {t('home.entry').toUpperCase()}
            </Text>
            <Text variant="v2Section" color="blue" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
              {entry}
            </Text>
          </View>
          {prize && (
            <>
              <View style={styles.divider} />
              <View style={styles.stat}>
                <Text variant="v2SmallBold" color="blue" style={styles.caps} maxFontSizeMultiplier={1.1}>
                  {t('home.prize').toUpperCase()}
                </Text>
                <Text variant="v2Section" color="blue" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
                  {prize}
                </Text>
              </View>
            </>
          )}
          <View style={styles.flex} />
          <View style={styles.spots}>
            {!narrow && <Ionicons name="people" size={14} color={colors.lime} />}
            <Text variant="v2BodyBold" color="lime" numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {spots}
            </Text>
          </View>
        </View>
      </View>
    </PressableScale>
  );
});

/** Loading placeholder: same size. */
export function TournamentCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, styles.skel, { width }]}>
      <View style={styles.content}>
        <View style={styles.top}>
          <Skeleton tone="navy" width={96} height={30} r={15} />
          <Skeleton tone="navy" width={70} height={26} r={13} />
        </View>
        <View style={styles.flex} />
        <Skeleton tone="navy" width={110} height={12} />
        <Skeleton tone="navy" width="85%" height={26} style={styles.title} />
        <Skeleton tone="navy" width="70%" height={14} style={styles.meta} />
        <Skeleton tone="navy" height={64} r={16} style={styles.panel} />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  card: { height: TOURNAMENT_CARD_H, borderRadius: 26, overflow: 'hidden', backgroundColor: colors.blueDeep, borderWidth: 1, borderColor: colors.line },
  skel: { borderWidth: 0 },
  content: { flex: 1, padding: 16 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sportChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lime, borderRadius: 99, paddingHorizontal: 12, height: 32 },
  statusPill: {
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.overlayBlue,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    borderRadius: 99,
    paddingHorizontal: 12,
    height: 28,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime },
  caps: { letterSpacing: 1.2 },
  title: { marginTop: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  metaGap: { marginLeft: 8 },
  panel: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    // White panel (owner spec): navy Entry/Prize text stands out against the dark photo.
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  panelNarrow: { gap: 8, paddingHorizontal: 12 },
  stat: { gap: 2 },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.line },
  // Spots stay distinct: Deep Navy pill with lime icon + count.
  spots: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.blue, borderRadius: 99, paddingHorizontal: 10, height: 30 },
});
