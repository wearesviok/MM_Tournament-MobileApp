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

/** "KKS 168/6 vs EDE 142/4 · 17.3 ov" / "VYF 2 – 1 ALJ · 67'" (overs shown once). */
function scoreLine(score: MatchScore, home: Team, away: Team, clock?: string): string {
  if (score.kind === 'cricket') {
    const side = (t: Team, inn?: { runs: number; wickets: number }) => `${t.shortName} ${inn ? `${inn.runs}/${inn.wickets}` : '–'}`;
    const batting = score.away ?? score.home;
    const overs = batting ? ` · ${batting.overs.endsWith('.0') ? batting.overs.slice(0, -2) : batting.overs} ov` : '';
    return `${side(home, score.home)} vs ${side(away, score.away)}${overs}`;
  }
  if (score.kind === 'goals') return `${home.shortName} ${score.home} – ${score.away} ${away.shortName}${clock ? ` · ${clock}` : ''}`;
  return `${home.shortName} ${score.home.at(-1) ?? 0} – ${score.away.at(-1) ?? 0} ${away.shortName}`;
}

/**
 * Live match banner (reference: photo card): tag pill · tournament title ·
 * score line · lime "Match centre" button + key status. Public for guests.
 */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const title = tr?.shortName ?? tr?.name ?? `${home.name} vs ${away.name}`;
  const line = scoreLine(match.score, home, away, match.live?.clock);
  const status = match.live?.keyStatus ?? match.statusText;
  const tag = [t('common.live'), match.stage].filter(Boolean).join(' · ');
  const open = () => onPress(match.id);
  return (
    <PressableScale
      onPress={open}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${tag}. ${title}. ${home.name} versus ${away.name}. ${line}. ${status}`}
      accessibilityHint={t('home.matchCentre')}
      style={[styles.card, { width }]}
    >
      <PhotoBackdrop photo={SPORT_PHOTO[match.sport]} stops={[0.35, 0.5, 0.9]} />
      <View style={styles.content}>
        <View style={styles.tag}>
          <LiveDot />
          <Text variant="v2SmallBold" color="onBlue" numberOfLines={1} style={styles.tagText} maxFontSizeMultiplier={1.1}>
            {tag.toUpperCase()}
          </Text>
        </View>
        <View style={styles.flex} />
        <Text variant="liveTitle" color="onBlue" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {title}
        </Text>
        <Text variant="v2Body" color="onBlueSoft" numberOfLines={1} style={styles.line} maxFontSizeMultiplier={MAXF}>
          {line}
        </Text>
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

/** Loading placeholder: same size as the banner. */
export function LiveCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, styles.skel, { width }]}>
      <View style={styles.content}>
        <Skeleton tone="navy" width={150} height={24} r={12} />
        <View style={styles.flex} />
        <Skeleton tone="navy" width="70%" height={22} />
        <Skeleton tone="navy" width="55%" height={14} style={styles.line} />
        <View style={styles.bottom}>
          <Skeleton tone="navy" width={128} height={44} r={22} />
          <Skeleton tone="navy" width={120} height={14} />
        </View>
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { height: LIVE_CARD_H, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.blueDeep },
  skel: { backgroundColor: colors.blueDeep },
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
  bottom: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { height: 44, borderRadius: 22, backgroundColor: colors.lime, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 15 },
  status: { flex: 1 },
});
