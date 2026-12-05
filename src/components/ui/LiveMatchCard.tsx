import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Polygon } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { data, tournamentById, type HomePromo, type Match, type MatchScore, type Team } from '@/data';
import { useT } from '@/i18n';
import { colors, fontFamily } from '@/theme';
import { PhotoBackdrop, SPORT_PHOTO } from './PhotoBackdrop';
import { TeamCrest } from './TeamCrest';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export const LIVE_CARD_H = 212;
const MAXF = 1.2;

/** Small pulsing dot (static under Reduce Motion). */
export function LiveDot({ size = 7, color = colors.lime }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    v.value = withRepeat(withTiming(0.3, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(v);
  }, [reduced, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

type Side = 'home' | 'away';
type SideScore = { main: string; sub?: string };

/** One side's score: cricket "168/6" + "17.3 ov"; football goals; racket sports current game + set count. */
function sideScore(score: MatchScore, side: Side): SideScore {
  if (score.kind === 'cricket') {
    const inn = score[side];
    if (!inn) return { main: '–', sub: 'Yet to bat' };
    const ov = inn.overs.endsWith('.0') ? inn.overs.slice(0, -2) : inn.overs;
    return { main: `${inn.runs}/${inn.wickets}`, sub: `${ov} ov` };
  }
  if (score.kind === 'goals') return { main: String(score[side]) };
  const games = score[side];
  return { main: String(games.at(-1) ?? 0), sub: `Game ${Math.max(1, games.length)}` };
}

function ScoreRow({ team, s, active, lead }: { team: Team; s: SideScore; active: boolean; lead: boolean }) {
  return (
    <View style={styles.row}>
      <TeamCrest team={team} size={30} />
      <Text variant="v2BodyBold" color="onBlue" numberOfLines={1} style={styles.teamName} maxFontSizeMultiplier={MAXF}>
        {team.name}
      </Text>
      {active && <View style={styles.batting} accessibilityLabel="batting" />}
      <View style={styles.scoreBox}>
        <Text variant="v2Digit" color={lead ? 'lime' : 'onBlue'} numberOfLines={1} style={styles.score} maxFontSizeMultiplier={1}>
          {s.main}
        </Text>
        {!!s.sub && (
          <Text variant="v2Small" color="onBlueSoft" numberOfLines={1} style={styles.scoreSub} maxFontSizeMultiplier={1}>
            {s.sub}
          </Text>
        )}
      </View>
    </View>
  );
}

/** Which side is ahead (goals / current game); cricket highlights the batting side. */
function leader(score: MatchScore, active?: Side): Side | undefined {
  if (score.kind === 'cricket') return active ?? (score.away ? 'away' : 'home');
  const h = score.kind === 'goals' ? score.home : (score.home.at(-1) ?? 0);
  const a = score.kind === 'goals' ? score.away : (score.away.at(-1) ?? 0);
  return h === a ? undefined : h > a ? 'home' : 'away';
}

/**
 * Live scoreboard card (photo backdrop): LIVE tag + tournament, both teams with
 * crest, name and big score (overs / clock / game), key status and a lime
 * "Match centre" button. Public for guests.
 */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const event = tr?.shortName ?? tr?.name;
  const status = match.live?.keyStatus ?? match.statusText;
  const tag = [t('common.live'), match.stage].filter(Boolean).join(' · ');
  const h = sideScore(match.score, 'home');
  const a = sideScore(match.score, 'away');
  const active = match.live?.activeSide;
  const lead = leader(match.score, active);
  const clock = match.score.kind === 'goals' ? match.live?.clock : undefined;
  return (
    <PressableScale
      onPress={() => onPress(match.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${tag}. ${event ?? ''}. ${home.name} ${h.main}${h.sub ? `, ${h.sub}` : ''}. ${away.name} ${a.main}${a.sub ? `, ${a.sub}` : ''}. ${clock ?? ''} ${status}`}
      accessibilityHint={t('home.matchCentre')}
      style={[styles.card, { width }]}
    >
      <PhotoBackdrop photo={SPORT_PHOTO[match.sport]} stops={[0.55, 0.78, 0.94]} leftShade={0.35} />
      <View style={styles.content}>
        <View style={styles.head}>
          <View style={styles.tag}>
            <LiveDot />
            <Text variant="v2SmallBold" color="onBlue" numberOfLines={1} style={styles.tagText} maxFontSizeMultiplier={1.1}>
              {tag.toUpperCase()}
            </Text>
          </View>
          <Text variant="v2SmallBold" color="onBlueSoft" numberOfLines={1} style={styles.event} maxFontSizeMultiplier={1.1}>
            {clock ? `${clock} · ` : ''}
            {event}
          </Text>
        </View>

        <View style={styles.board}>
          <ScoreRow team={home} s={h} active={active === 'home'} lead={lead === 'home'} />
          <View style={styles.divider} />
          <ScoreRow team={away} s={a} active={active === 'away'} lead={lead === 'away'} />
        </View>

        <View style={styles.bottom}>
          {/* Visual button only: the whole card is the touch target (no nested buttons). */}
          <View style={styles.cta} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text variant="v2BodyBold" color="onLime" numberOfLines={1} style={styles.ctaText} maxFontSizeMultiplier={1.1}>
              {t('home.matchCentre')}
            </Text>
          </View>
          <Text variant="v2BodyBold" color="onBlue" numberOfLines={2} style={styles.status} maxFontSizeMultiplier={MAXF}>
            {status}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
});

const PROMO_PHOTO: Record<HomePromo['photo'], number> = {
  trophy: require('../../../assets/images/cards/trophy.jpg') as number,
  football: require('../../../assets/photos/live-football.jpg') as number,
  badminton: require('../../../assets/photos/live-badminton.jpg') as number,
  pickleball: require('../../../assets/photos/live-pickleball.jpg') as number,
  cricket: require('../../../assets/photos/live-cricket.jpg') as number,
};

/**
 * Promo / ad creative in the Home carousel (same frame as a live card). Real-ad
 * layout in the advertiser's own colours: brand wordmark + "Ad" label, photo on
 * the right behind a slanted edge, and per kind a date block (event), price
 * with the old price struck through + badge (product), or a promo code (offer).
 */
export const PromoCard = memo(function PromoCard({ promo, width, onPress }: { promo: HomePromo; width: number; onPress: (p: HomePromo) => void }) {
  const c = promo.colors;
  const photoW = Math.round(width * 0.5);
  const cut = 34; // slant of the photo edge
  const a11y = [promo.sponsored ? 'Ad' : undefined, promo.brand, promo.title, promo.subtitle, promo.date && `${promo.date.day} ${promo.date.month}`, promo.fact, promo.price && `${promo.price}, was ${promo.was}`, promo.badge, promo.code && `code ${promo.code}`, promo.cta]
    .filter(Boolean)
    .join('. ');
  return (
    <PressableScale onPress={() => onPress(promo)} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={a11y} style={[styles.card, { width, backgroundColor: c.bg }]}>
      {/* Photo on the right, slanted left edge in the creative's background colour. */}
      <View style={[styles.adPhoto, { width: photoW }]} pointerEvents="none">
        <Image source={PROMO_PHOTO[promo.photo]} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
      </View>
      <Svg width={width} height={LIVE_CARD_H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Polygon points={`0,0 ${width - photoW + cut},0 ${width - photoW},${LIVE_CARD_H} 0,${LIVE_CARD_H}`} fill={c.bg} />
      </Svg>

      {promo.badge && (
        <View style={[styles.badge, { backgroundColor: c.badgeBg ?? c.accent }]} pointerEvents="none">
          <Text variant="v2SmallBold" style={[styles.badgeText, { color: c.badgeFg ?? c.accentFg }]} numberOfLines={2} maxFontSizeMultiplier={1}>
            {promo.badge.replace(' ', '\n')}
          </Text>
        </View>
      )}

      {promo.kind === 'event' && promo.date && (
        <View style={[styles.dateBlock, styles.dateStamp, { backgroundColor: c.accent }]} pointerEvents="none">
          <Text variant="v2BodyBold" style={[styles.dateDay, { color: c.accentFg }]} maxFontSizeMultiplier={1}>
            {promo.date.day}
          </Text>
          <Text variant="v2SmallBold" style={[styles.dateMonth, { color: c.accentFg }]} maxFontSizeMultiplier={1}>
            {promo.date.month}
          </Text>
        </View>
      )}

      <View style={[styles.adBody, { width: width - photoW + 8 }]}>
        <View style={styles.adHead}>
          <Text variant="v2SmallBold" numberOfLines={1} style={[styles.brand, { color: c.fg }]} maxFontSizeMultiplier={1}>
            {promo.brand}
          </Text>
          {promo.sponsored && (
            <View style={[styles.adChip, { borderColor: c.fg }]}>
              <Text variant="v2SmallBold" style={[styles.adChipText, { color: c.fg }]} maxFontSizeMultiplier={1}>
                Ad
              </Text>
            </View>
          )}
        </View>


        <Text variant="v2BodyBold" numberOfLines={2} style={[styles.adTitle, width < 345 && styles.adTitleNarrow, { color: c.fg }]} maxFontSizeMultiplier={MAXF}>
          {promo.title}
        </Text>
        <Text variant="v2Body" numberOfLines={1} style={[styles.adSub, { color: c.fg }]} maxFontSizeMultiplier={MAXF}>
          {promo.subtitle}
        </Text>

        <View style={styles.flex} />
        {promo.kind === 'product' && promo.price && (
          <View style={styles.priceRow}>
            <Text variant="v2BodyBold" style={[styles.price, { color: c.fg }]} maxFontSizeMultiplier={1}>
              {promo.price}
            </Text>
            {promo.was && (
              <Text variant="v2Small" style={[styles.was, { color: c.fg }]} maxFontSizeMultiplier={1}>
                {promo.was}
              </Text>
            )}
          </View>
        )}
        {promo.kind === 'offer' && promo.code && (
          <View style={[styles.code, { borderColor: c.accent }]}>
            <Text variant="v2SmallBold" style={[styles.codeText, { color: c.accent }]} numberOfLines={1} maxFontSizeMultiplier={1}>
              CODE {promo.code}
            </Text>
          </View>
        )}
        {promo.kind === 'event' && promo.fact && (
          <Text variant="v2BodyBold" numberOfLines={1} style={[styles.fact, { color: c.accent }]} maxFontSizeMultiplier={MAXF}>
            {promo.fact}
          </Text>
        )}
        <View style={[styles.adCta, { backgroundColor: c.accent }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text variant="v2BodyBold" style={[styles.adCtaText, { color: c.accentFg }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {promo.cta} →
          </Text>
        </View>
      </View>
    </PressableScale>
  );
});

/** Loading placeholder: same size and shape as the scoreboard card. */
export function LiveCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, styles.skel, { width }]}>
      <View style={styles.content}>
        <Skeleton tone="navy" width={150} height={28} r={14} />
        <Skeleton tone="navy" width="100%" height={89} r={14} style={styles.skelBoard} />
        <View style={styles.bottom}>
          <Skeleton tone="navy" width={128} height={44} r={22} />
          <Skeleton tone="navy" width={110} height={14} />
        </View>
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { height: LIVE_CARD_H, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.blueDeep },
  skel: { backgroundColor: colors.blueDeep },
  skelBoard: { marginTop: 10 },
  content: { flex: 1, padding: 16 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.overlayBlue,
    borderRadius: 99,
    paddingHorizontal: 12,
    height: 28,
    maxWidth: '100%',
  },
  tagText: { letterSpacing: 1, flexShrink: 1 },
  adPhoto: { position: 'absolute', right: 0, top: 0, bottom: 0 },
  adBody: { flex: 1, padding: 16 },
  adHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brand: { fontSize: 11, lineHeight: 14, letterSpacing: 1.4, flexShrink: 1 },
  adChip: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, height: 16, justifyContent: 'center', opacity: 0.85 },
  adChipText: { fontSize: 9.5, lineHeight: 12 },
  dateBlock: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center' },
  dateStamp: { position: 'absolute', top: 12, right: 12, boxShadow: `0px 4px 10px ${colors.shadowBlue}` },
  dateDay: { fontSize: 18, lineHeight: 20, fontFamily: fontFamily.bodyBlack },
  dateMonth: { fontSize: 10, lineHeight: 12, letterSpacing: 1.2 },
  adTitle: { fontSize: 19, lineHeight: 22, marginTop: 8, fontFamily: fontFamily.bodyHeavy },
  adTitleNarrow: { fontSize: 16.5, lineHeight: 20 },
  adSub: { fontSize: 12.5, lineHeight: 16, marginTop: 3, opacity: 0.9 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 },
  price: { fontSize: 22, lineHeight: 26, fontFamily: fontFamily.bodyBlack },
  was: { fontSize: 13, textDecorationLine: 'line-through', opacity: 0.75 },
  code: { alignSelf: 'flex-start', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 8, paddingHorizontal: 8, height: 26, justifyContent: 'center', marginBottom: 8 },
  codeText: { fontSize: 11.5, letterSpacing: 1 },
  fact: { fontSize: 14, marginBottom: 8 },
  adCta: { alignSelf: 'flex-start', height: 38, borderRadius: 19, paddingHorizontal: 18, justifyContent: 'center' },
  adCtaText: { fontSize: 14 },
  badge: { position: 'absolute', right: 12, top: 12, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }], boxShadow: `0px 4px 10px ${colors.shadowBlue}` },
  badgeText: { fontSize: 12, lineHeight: 13, textAlign: 'center', fontFamily: fontFamily.bodyBlack },
  line: { marginTop: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  event: { flex: 1, textAlign: 'right' },
  board: { marginTop: 10, backgroundColor: colors.overlayBlue, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40 },
  teamName: { flex: 1, minWidth: 0 },
  batting: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime },
  scoreBox: { alignItems: 'flex-end', minWidth: 54 },
  score: { fontSize: 24, lineHeight: 26 },
  scoreSub: { fontSize: 10.5, lineHeight: 12, marginTop: -1 },
  divider: { height: 1, backgroundColor: colors.onBlueFaint },
  bottom: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { height: 44, borderRadius: 22, backgroundColor: colors.lime, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 15 },
  status: { flex: 1 },
});
