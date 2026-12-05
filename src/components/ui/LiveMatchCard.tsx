import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { colors } from '@/theme';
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
 * Promo in the Home carousel (same frame as a live card): an upcoming
 * tournament or a sponsored ad. Ads always show their "Sponsored" tag.
 */
export const PromoCard = memo(function PromoCard({ promo, width, onPress }: { promo: HomePromo; width: number; onPress: (p: HomePromo) => void }) {
  const ad = promo.kind === 'ad';
  return (
    <PressableScale
      onPress={() => onPress(promo)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${promo.tag}. ${promo.title}. ${promo.subtitle}. ${promo.cta}`}
      style={[styles.card, { width }]}
    >
      <PhotoBackdrop photo={PROMO_PHOTO[promo.photo]} stops={[0.3, 0.5, 0.92]} />
      <View style={styles.content}>
        <View style={[styles.tag, ad ? styles.tagAd : styles.tagPromo]}>
          {!ad && <View style={styles.promoDot} />}
          <Text variant="v2SmallBold" color={ad ? 'onBlue' : 'onLime'} numberOfLines={1} style={styles.tagText} maxFontSizeMultiplier={1.1}>
            {promo.tag.toUpperCase()}
          </Text>
        </View>
        <View style={styles.flex} />
        <Text variant="liveTitle" color="onBlue" numberOfLines={2} maxFontSizeMultiplier={MAXF}>
          {promo.title}
        </Text>
        <Text variant="v2Body" color="onBlueSoft" numberOfLines={1} style={styles.line} maxFontSizeMultiplier={MAXF}>
          {promo.subtitle}
        </Text>
        <View style={styles.bottom}>
          <View style={styles.cta} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text variant="v2BodyBold" color="onLime" numberOfLines={1} style={styles.ctaText} maxFontSizeMultiplier={1.1}>
              {promo.cta} →
            </Text>
          </View>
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
  tagPromo: { backgroundColor: colors.lime },
  tagAd: { backgroundColor: colors.overlayBlue, borderWidth: 1, borderColor: colors.outlineOnDark },
  promoDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink },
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
