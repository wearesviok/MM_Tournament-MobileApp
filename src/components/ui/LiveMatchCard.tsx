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
import { data, tournamentById, type Match, type MatchScore, type Team, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { colors, spacing } from '@/theme';
import { feeLabel, shortDateRange, spotsLabel } from '@/utils/labels';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { SportIcon } from './SportIcon';
import { TeamCrest } from './TeamCrest';
import { Text } from './Text';

/** Base size from the Home layout spec (390 pt design width). */
export const LIVE_CARD = { width: 240, height: 335, radius: 22 } as const;

/** Small pulsing dot (static under Reduce Motion). */
export function LiveDot({ size = 6, color = colors.onNavy }: { size?: number; color?: string }) {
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

function LivePill() {
  const { t } = useT();
  return (
    <View style={styles.pill} accessibilityElementsHidden>
      <LiveDot />
      <Text variant="overline" color="onNavy" style={styles.pillText}>
        {t('common.live')}
      </Text>
    </View>
  );
}

type Side = 'home' | 'away';

function Score({ score, side }: { score: MatchScore; side: Side }) {
  if (score.kind === 'cricket') {
    const inn = score[side];
    if (!inn) return <Text variant="metaSmall" color="cardTextSecondary">Yet to bat</Text>;
    const overs = inn.overs.endsWith('.0') ? inn.overs.slice(0, -2) : inn.overs;
    return (
      <View style={styles.scoreRow}>
        <Text variant="liveScore" color="cardText">
          {inn.runs}/{inn.wickets}
        </Text>
        <Text variant="metaSmall" color="cardTextSecondary">
          {overs} ov
        </Text>
      </View>
    );
  }
  if (score.kind === 'goals') return <Text variant="liveScore" color="cardText">{score[side]}</Text>;
  const games = score[side];
  return (
    <View style={styles.scoreRow}>
      {games.map((g, i) => (
        <Text key={i} variant="liveScore" color={i === games.length - 1 ? 'cardText' : 'textMuted'}>
          {g}
        </Text>
      ))}
    </View>
  );
}

function TeamBlock({ team, side, score }: { team: Team; side: Side; score: MatchScore }) {
  return (
    <View style={styles.team}>
      <TeamCrest team={team} size={48} />
      <Text variant="teamName" color="cardText" align="center" numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {team.name}
      </Text>
      <Score score={score} side={side} />
    </View>
  );
}

/** Tall white live card (240 × 335 at 390 pt): tournament + LIVE, two teams, status. */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const title = [tr?.shortName ?? tr?.name, match.stage].filter(Boolean).join(' · ');
  return (
    <PressableScale
      onPress={() => onPress(match.id)}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`Live. ${title}. ${home.name} versus ${away.name}. ${match.statusText}`}
      accessibilityHint="Opens the match centre"
      style={[styles.card, { width }]}
    >
      <View style={styles.top}>
        <Text variant="metaSmall" color="cardTextSecondary" numberOfLines={2} style={styles.flex} maxFontSizeMultiplier={1.3}>
          {title}
        </Text>
        <LivePill />
      </View>
      <View style={styles.middle}>
        <TeamBlock team={home} side="home" score={match.score} />
        <Text variant="metaSmall" color="cardTextSecondary">
          vs
        </Text>
        <TeamBlock team={away} side="away" score={match.score} />
      </View>
      <Text variant="metaSmall" color="cardTextSecondary" align="center" numberOfLines={2} maxFontSizeMultiplier={1.3}>
        {match.statusText}
      </Text>
    </PressableScale>
  );
});

/** Same-size card for "Starting soon" (no live matches). */
export const StartingSoonCard = memo(function StartingSoonCard({
  tournament: tr,
  width,
  onPress,
}: {
  tournament: Tournament;
  width: number;
  onPress: (id: string) => void;
}) {
  const { t } = useT();
  const date = shortDateRange(tr.startDate, tr.endDate);
  const fee = feeLabel(t, tr);
  const spots = spotsLabel(t, tr);
  return (
    <PressableScale
      onPress={() => onPress(tr.id)}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${tr.name}. ${t(`sports.${tr.sport}`)}, ${tr.area}. ${t('home.startsOn', { date })}. ${fee}. ${spots.text}.`}
      accessibilityHint="Opens tournament details"
      style={[styles.card, { width }]}
    >
      <Text variant="metaSmall" color="cardTextSecondary" numberOfLines={1}>
        {t('home.startsOn', { date })}
      </Text>
      <View style={styles.middle}>
        <View style={styles.soonIcon}>
          <SportIcon sport={tr.sport} size={36} color="navy" />
        </View>
        <Text variant="cardSubheading" color="cardText" align="center" numberOfLines={3} maxFontSizeMultiplier={1.3}>
          {tr.name}
        </Text>
        <Text variant="metaSmall" color="cardTextSecondary" align="center" numberOfLines={1}>
          {t(`sports.${tr.sport}`)} · {tr.area}
        </Text>
      </View>
      <View style={styles.soonFoot}>
        <Text variant="teamName" color="cardText" numberOfLines={1}>
          {fee}
        </Text>
        <Text variant="metaSmall" color="cardTextSecondary" numberOfLines={1}>
          {spots.text}
        </Text>
      </View>
    </PressableScale>
  );
});

/** Loading placeholder, same size as the live card. */
export function LiveCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, { width }]}>
      <View style={styles.top}>
        <Skeleton width="55%" height={12} />
        <Skeleton width={48} height={20} r={10} />
      </View>
      <View style={styles.middle}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.team}>
            <Skeleton width={48} height={48} r={24} />
            <Skeleton width={110} height={14} />
            <Skeleton width={70} height={26} />
          </View>
        ))}
      </View>
      <Skeleton width="70%" height={12} style={styles.center} />
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  card: {
    height: LIVE_CARD.height,
    borderRadius: LIVE_CARD.radius,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.live,
    borderRadius: 10,
    paddingHorizontal: 8,
    height: 20,
  },
  pillText: { fontSize: 11, letterSpacing: 0.8 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  team: { alignItems: 'center', gap: 4, alignSelf: 'stretch' },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  soonIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  soonFoot: { alignItems: 'center', gap: 2 },
  center: { alignSelf: 'center' },
});
