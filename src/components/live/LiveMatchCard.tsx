import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo, useId, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import type { Match } from '@/data';
import { useT } from '@/i18n';
import { fontFamily, lv } from '@/theme';
import { toLiveCardModel, type LiveCardModel, type LiveSide, type RecentEvent } from './liveCardModel';

/** Live cards are about 4:5 (width × 1.25). Promo cards in the same carousel use the same frame. */
export const liveCardHeight = (width: number) => Math.round(width * 1.25);

/** Night-venue photo per sport (owner-supplied, navy grade). Others fall back to the generic stadium. */
const VENUE_PHOTO: Partial<Record<Match['sport'], number>> = {
  cricket: require('../../../assets/images/live/cricket.jpg') as number,
  football: require('../../../assets/images/live/football.jpg') as number,
  badminton: require('../../../assets/images/live/badminton.jpg') as number,
  volleyball: require('../../../assets/images/live/volleyball.jpg') as number,
  pickleball: require('../../../assets/images/live/pickleball.jpg') as number,
  basketball: require('../../../assets/images/live/basketball.jpg') as number,
  cycling: require('../../../assets/images/live/cycling.jpg') as number,
  // assets/images/live/tennis.jpg is stored for when tennis becomes a sport.
};
const GENERIC_PHOTO = VENUE_PHOTO.football!;
export const venuePhoto = (sport: Match['sport']) => VENUE_PHOTO[sport] ?? GENERIC_PHOTO;
/** background-position: center 40%. */
export const PHOTO_POSITION = { top: '40%', left: '50%' } as const;
const MAXF = 1.15; // fixed-size card: cap font scaling so nothing clips

/** Photo + the readability overlay (dark top, clear middle, dark bottom). */
function Backdrop({ sport, w, h, video }: { sport: Match['sport']; w: number; h: number; video?: ReactNode }) {
  const id = `lv${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <Image
        source={venuePhoto(sport)}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={PHOTO_POSITION}
        transition={0}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      {video}
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lv.overlay} stopOpacity={0.75} />
            <Stop offset="0.24" stopColor={lv.overlay} stopOpacity={0.15} />
            <Stop offset="0.46" stopColor={lv.overlay} stopOpacity={0.2} />
            <Stop offset="0.66" stopColor={lv.overlay} stopOpacity={0.92} />
            <Stop offset="1" stopColor={lv.overlay} stopOpacity={0.97} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${id})`} />
      </Svg>
    </>
  );
}

/** 28 pt crest: logo, or the 3-letter code on the team colour. */
export function Crest({ t, size = 28 }: { t: LiveSide; size?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (t.logoUrl) return <Image source={{ uri: t.logoUrl }} style={[styles.crest, box]} contentFit="cover" />;
  return (
    <View style={[styles.crest, box, { backgroundColor: t.color }]}>
      <Text variant="v2SmallBold" style={[styles.crestText, size > 32 && styles.crestTextLg]} maxFontSizeMultiplier={1}>
        {t.short}
      </Text>
    </View>
  );
}

/** Recent-event chip (20 pt): cricket balls, football goals and cards. */
function EventChip({ e }: { e: RecentEvent }) {
  if (e.kind === 'ball') {
    const v = e.value.toUpperCase();
    const bg = v === '6' ? lv.lime : v === '4' ? lv.text : v === 'W' ? lv.red : lv.chip;
    const fg = v === '6' || v === '4' ? lv.bg : lv.text;
    return (
      <View style={[styles.chip, { backgroundColor: bg }]}>
        <Text variant="v2SmallBold" style={[styles.chipText, { color: fg }]} maxFontSizeMultiplier={1}>
          {e.value}
        </Text>
      </View>
    );
  }
  if (e.kind === 'goal')
    return (
      <View style={styles.chip}>
        <Ionicons name="football" size={12} color={lv.text} />
      </View>
    );
  return (
    <View style={styles.chip}>
      <View style={[styles.cardIcon, { backgroundColor: e.red ? lv.red : lv.yellow }]} />
    </View>
  );
}

/** One side: crest + name (+ "17.3 ov · batting") + score, on one row. */
function ScoreRow({ t, size = 28 }: { t: LiveSide; size?: number }) {
  return (
    <View style={[styles.row, !t.active && styles.inactive]}>
      <Crest t={t} />
      <View style={styles.nameCol}>
        <Text variant="v2BodyBold" style={styles.name} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {t.name}
        </Text>
        {(t.sub || t.status) && (
          <Text variant="v2Small" style={styles.sub} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
            {t.sub}
            {t.sub && t.status ? ' · ' : ''}
            {!!t.status && <Text style={styles.status}>{t.status}</Text>}
          </Text>
        )}
      </View>
      {t.games !== undefined && (
        <Text style={styles.games} maxFontSizeMultiplier={1}>
          {t.games} ·
        </Text>
      )}
      {t.status === 'serving' && <View style={styles.serve} />}
      <Text style={[styles.score, { fontSize: size, lineHeight: size + 4, color: t.active ? lv.lime : lv.text }]} maxFontSizeMultiplier={1}>
        {t.score}
      </Text>
    </View>
  );
}

/** Cricket chase: runs ÷ target, white tick at the target. */
function ChaseBar({ runs, target }: { runs: number; target: number }) {
  const pct = Math.max(0, Math.min(1, runs / target));
  return (
    <View style={styles.chase}>
      <View style={styles.chaseHead}>
        <Text variant="v2SmallBold" style={styles.chaseRuns} maxFontSizeMultiplier={1}>
          {runs}
        </Text>
        <Text variant="v2Small" style={styles.chaseTarget} maxFontSizeMultiplier={1}>
          Target {target}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%` }]} />
        <View style={styles.tick} />
      </View>
    </View>
  );
}

/** Sport-specific score module. */
function ScoreModule({ m }: { m: LiveCardModel }) {
  const [a, b] = m.teams;
  if (m.status === 'upcoming')
    return (
      <View style={styles.vs}>
        {[a, b].map((t, i) => (
          <View key={i} style={styles.vsSide}>
            <Crest t={t} size={44} />
            <Text variant="v2BodyBold" style={styles.vsName} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
              {t.name}
            </Text>
          </View>
        ))}
        <Text style={styles.vsText} maxFontSizeMultiplier={1}>
          VS
        </Text>
      </View>
    );
  if (m.sport === 'cricket') {
    if (m.singleRow)
      return (
        <View>
          <ScoreRow t={a} />
          {!!m.projected && (
            <Text variant="v2SmallBold" style={styles.projected} maxFontSizeMultiplier={MAXF}>
              {m.projected}
            </Text>
          )}
        </View>
      );
    return (
      <View>
        <ScoreRow t={a} />
        {m.chase && <ChaseBar runs={m.chase.runs} target={m.chase.target} />}
        <View style={!m.chase && styles.rowGap}>
          <ScoreRow t={b} size={m.status === 'finished' ? 28 : 18} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.rows}>
      <ScoreRow t={a} />
      <ScoreRow t={b} />
    </View>
  );
}

/**
 * Live match card (≈4:5) for the Home carousel. One layout for every sport:
 * header (LIVE badge + tournament) → rates + recent-event chips → an empty
 * photo window → sport-specific score module → situation strip (stage + key
 * situation in lime) → venue. The whole card is one tap target (Match Centre).
 * Also renders "starting soon" (crests head-to-head, VS) and finished states.
 */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress, video, hint }: { match: Match; width: number; onPress: (id: string) => void; /** Moving picture over the venue photo. */ video?: ReactNode; hint?: string }) {
  const { t } = useT();
  const m = useMemo(() => toLiveCardModel(match), [match]);
  const h = liveCardHeight(width);
  const badge = m.status === 'live' ? [t('common.live').toUpperCase(), m.clock].filter(Boolean).join(' · ') : m.status === 'upcoming' ? (m.clock ?? '') : (m.clock ?? 'Result');
  return (
    <PressableScale
      onPress={() => onPress(m.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={m.a11y}
      accessibilityHint={hint ?? t('home.matchCentre')}
      style={[styles.card, { width, height: h }]}
    >
      {/* Clip layer: rounds the photo; the outer card keeps its neumorphic shadow unclipped. */}
      <View style={styles.clip}>
        <Backdrop sport={m.sport} w={width} h={h} video={video} />
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={[styles.badge, m.status !== 'live' && styles.badgeOff]}>
              {m.status === 'live' && <View style={styles.badgeDot} />}
              <Text variant="v2BodyBold" style={[styles.badgeText, m.status !== 'live' && styles.badgeTextOff]} numberOfLines={1} maxFontSizeMultiplier={1}>
                {badge}
              </Text>
            </View>
            <Text variant="v2BodyBold" style={styles.tournament} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
              {m.tournamentName}
            </Text>
          </View>

          <View style={styles.subHeader}>
            <Text variant="v2SmallBold" style={styles.rates} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
              {m.rates ?? ''}
            </Text>
            {m.recentEvents.length > 0 && (
              <View style={styles.chips}>
                {m.recentEvents.map((e, i) => (
                  <EventChip key={i} e={e} />
                ))}
              </View>
            )}
          </View>

          {/* Photo window: nothing here so the venue shows through. */}
          <View style={styles.flex} />

          <ScoreModule m={m} />

          <View style={styles.strip}>
            {!!m.stage && (
              <Text variant="v2SmallBold" style={styles.stage} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
                {m.stage.toUpperCase()}
              </Text>
            )}
            {!!m.situation && (
              <Text variant="v2BodyBold" style={styles.situation} numberOfLines={2} maxFontSizeMultiplier={MAXF}>
                {m.situation}
              </Text>
            )}
          </View>

          {!!m.venue && (
            <View style={styles.venueRow}>
              <Text variant="v2Body" style={styles.venue} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
                {m.venue}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={lv.lime} />
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
});

/** Loading placeholder: same frame as the live card. */
export function LiveCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, styles.clip, styles.skel, { width, height: liveCardHeight(width) }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Skeleton tone="navy" width={120} height={30} r={15} />
          <Skeleton tone="navy" width={100} height={14} />
        </View>
        <View style={styles.flex} />
        <Skeleton tone="navy" width="80%" height={28} r={8} />
        <Skeleton tone="navy" width="70%" height={28} r={8} style={styles.skelGap} />
        <Skeleton tone="navy" width="100%" height={38} r={10} style={styles.skelGap} />
        <Skeleton tone="navy" width={160} height={14} style={styles.skelGap} />
      </View>
    </SkeletonGroup>
  );
}

const shade = { textShadowColor: lv.overlay, textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  // Neumorphic: raised from the navy page by a soft light (top-left) and dark (bottom-right) shadow.
  card: { borderRadius: 26, backgroundColor: lv.bg, boxShadow: lv.neuRaised },
  clip: { flex: 1, borderRadius: 26, overflow: 'hidden' },
  skel: { backgroundColor: lv.skyBottom },
  skelGap: { marginTop: 10 },
  content: { flex: 1, padding: 18 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, borderRadius: 15, paddingHorizontal: 12, backgroundColor: lv.lime16, flexShrink: 0 },
  badgeOff: { backgroundColor: lv.soon },
  badgeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: lv.lime, boxShadow: `0px 0px 8px ${lv.limeGlow}` },
  badgeText: { color: lv.lime, fontSize: 13, lineHeight: 16, letterSpacing: 0.4 },
  badgeTextOff: { color: lv.text },
  tournament: { flex: 1, color: lv.text85, fontSize: 14, lineHeight: 18, fontFamily: fontFamily.bodySemiBold, textAlign: 'right', ...shade },
  subHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 20 },
  rates: { flex: 1, color: lv.text75, fontSize: 12, lineHeight: 16, ...shade },
  chips: { flexDirection: 'row', gap: 4 },
  chip: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: lv.chip },
  chipText: { fontSize: 10, lineHeight: 12 },
  cardIcon: { width: 8, height: 11, borderRadius: 1.5 },
  rows: { gap: 10 },
  rowGap: { marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  inactive: { opacity: 0.75 },
  crest: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: lv.border },
  crestText: { color: lv.text, fontSize: 9.5, lineHeight: 11, letterSpacing: 0.3, fontFamily: fontFamily.bodyHeavy },
  crestTextLg: { fontSize: 13, lineHeight: 15 },
  nameCol: { flex: 1, minWidth: 0 },
  name: { color: lv.text, fontSize: 16, lineHeight: 20 },
  sub: { color: lv.text70, fontSize: 11.5, lineHeight: 15 },
  status: { color: lv.lime, fontFamily: fontFamily.bodySemiBold },
  games: { color: lv.text70, fontSize: 15, lineHeight: 20, fontFamily: fontFamily.bodyHeavyItalic },
  serve: { width: 7, height: 7, borderRadius: 4, backgroundColor: lv.lime },
  score: { fontFamily: fontFamily.bodyHeavyItalic, textAlign: 'right', minWidth: 28 },
  chase: { marginTop: 8, marginBottom: 8, marginLeft: 38 },
  chaseHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  chaseRuns: { color: lv.lime, fontSize: 11, lineHeight: 14 },
  chaseTarget: { color: lv.text70, fontSize: 11, lineHeight: 14 },
  track: { height: 5, borderRadius: 3, backgroundColor: lv.track, justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: lv.lime },
  tick: { position: 'absolute', right: 0, width: 2, height: 9, borderRadius: 1, backgroundColor: lv.text },
  projected: { color: lv.text70, fontSize: 12, lineHeight: 16, marginTop: 6, marginLeft: 38 },
  vs: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-around' },
  vsSide: { width: '40%', alignItems: 'center', gap: 6 },
  vsName: { color: lv.text, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  vsText: { position: 'absolute', left: 0, right: 0, top: 12, textAlign: 'center', color: lv.text70, fontSize: 16, lineHeight: 20, fontFamily: fontFamily.bodyHeavyItalic },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: lv.lime08,
    borderWidth: 1,
    borderColor: lv.lime18,
  },
  stage: { color: lv.text70, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, flexShrink: 0, maxWidth: '45%' },
  situation: { flex: 1, color: lv.lime, fontSize: 13, lineHeight: 17, textAlign: 'right' },
  venueRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 },
  venue: { color: lv.text85, fontSize: 14, lineHeight: 18, flexShrink: 1 },
});
