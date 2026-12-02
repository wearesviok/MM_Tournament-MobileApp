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
import { colors, radius, spacing } from '@/theme';
import { shortDateRange } from '@/utils/labels';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { TeamCrest } from './TeamCrest';
import { Text } from './Text';

export const LIVE_CARD_HEIGHT = 150;

/** Small pulsing red dot (static under Reduce Motion). */
export function LiveDot({ size = 8 }: { size?: number }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    v.value = withRepeat(withTiming(0.3, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(v);
  }, [reduced, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.live }, style]} />;
}

type Side = 'home' | 'away';

function ScoreText({ score, side }: { score: MatchScore; side: Side }) {
  if (score.kind === 'cricket') {
    const inn = score[side];
    if (!inn) return <Text variant="bodyS" color="onNavyMuted">Yet to bat</Text>;
    const overs = inn.overs.endsWith('.0') ? inn.overs.slice(0, -2) : inn.overs;
    return (
      <View style={styles.baseline}>
        <Text variant="scoreM" color="onNavy">
          {inn.runs}/{inn.wickets}
        </Text>
        <Text variant="caption" color="onNavyMuted">
          {overs} ov
        </Text>
      </View>
    );
  }
  if (score.kind === 'goals') return <Text variant="scoreM" color="onNavy">{score[side]}</Text>;
  const games = score[side];
  return (
    <View style={styles.baseline}>
      {games.map((g, i) => (
        <Text key={i} variant="scoreM" color={i === games.length - 1 ? 'onNavy' : 'onNavyMuted'} style={styles.game}>
          {g}
        </Text>
      ))}
    </View>
  );
}

function TeamLine({ team, side, score }: { team: Team; side: Side; score: MatchScore }) {
  return (
    <View style={styles.team}>
      <TeamCrest team={team} size={28} />
      <Text variant="bodyStrong" color="onNavy" numberOfLines={1} style={styles.flex}>
        {team.name}
      </Text>
      <ScoreText score={score} side={side} />
    </View>
  );
}

/** Compact (~150 pt) live score card for the Home carousel. */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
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
        <Text variant="caption" color="onNavySecondary" numberOfLines={1} style={styles.flex}>
          {title}
        </Text>
        <View style={styles.badge}>
          <Text variant="overline" color="onNavy" style={styles.badgeText}>
            {t('common.live')}
          </Text>
        </View>
      </View>
      <TeamLine team={home} side="home" score={match.score} />
      <TeamLine team={away} side="away" score={match.score} />
      <Text variant="bodySStrong" color="lime" numberOfLines={1}>
        {match.statusText}
      </Text>
    </PressableScale>
  );
});

/** "Starting soon" card, shown instead of Live Now when nothing is live. */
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
  return (
    <PressableScale
      onPress={() => onPress(tr.id)}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${tr.name}. ${t(`sports.${tr.sport}`)}, ${tr.area}. ${t('home.startsOn', { date })}`}
      style={[styles.card, styles.soon, { width }]}
    >
      <View style={styles.soonIcon}>
        <SportIcon sport={tr.sport} size={24} color="navy" />
      </View>
      <View style={styles.flex}>
        <Text variant="h3" color="onNavy" numberOfLines={2}>
          {tr.name}
        </Text>
        <Text variant="bodyS" color="onNavySecondary" numberOfLines={1}>
          {t(`sports.${tr.sport}`)} · {tr.area}
        </Text>
        <Text variant="bodySStrong" color="lime" style={styles.soonDate}>
          {t('home.startsOn', { date })}
        </Text>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    height: LIVE_CARD_HEIGHT,
    borderRadius: radius.lg,
    backgroundColor: colors.navyRaised,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    justifyContent: 'space-between',
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  badge: { backgroundColor: colors.live, borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { letterSpacing: 1 },
  team: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  baseline: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  game: { minWidth: 22, textAlign: 'right' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, justifyContent: 'flex-start' },
  soonIcon: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  soonDate: { marginTop: spacing.sm },
});
