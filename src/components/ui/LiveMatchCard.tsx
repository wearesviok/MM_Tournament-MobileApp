import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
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
import { data, groundById, tournamentById, type Match, type MatchScore, type Team, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { feeLabel, shortDateRange, spotsLabel } from '@/utils/labels';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { SportIcon } from './SportIcon';
import { TeamCrest } from './TeamCrest';
import { Text } from './Text';

/** Fixed heights from the Home spec. Width = screen − 16 − 54. */
export const LIVE_CARD_H = 350;
export const SOON_CARD_H = 220;
export const liveCardWidth = (screenW: number) => screenW - 16 - 54;
const BLOCK = 108;
/** Fixed-height card: cap font scaling so nothing clips at large system fonts. */
const MAXF = 1.2;

/* ------------------------------ bits ------------------------------ */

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

function LivePill({ clock }: { clock?: string }) {
  const { t } = useT();
  return (
    <View style={styles.pill}>
      <LiveDot />
      <Text variant="microBold" color="onNavy" numberOfLines={1} maxFontSizeMultiplier={1}>
        {clock ?? t('common.live')}
      </Text>
    </View>
  );
}

/** Logo with a 2 pt white + 2 pt lime ring for the batting / attacking side. */
function Logo({ team, active }: { team: Team; active: boolean }) {
  return (
    <View style={[styles.ringLime, active && { borderColor: colors.lime }]}>
      <View style={[styles.ringWhite, active && { borderColor: colors.surface }]}>
        <TeamCrest team={team} size={48} />
      </View>
    </View>
  );
}

type Side = 'home' | 'away';

/** Main score + one sub-line (overs appear here ONCE, never in the status). */
function scoreParts(score: MatchScore, side: Side, active: boolean, t: (k: 'home.batting' | 'home.yetToBat' | 'home.gamesSoFar', v?: Record<string, string>) => string) {
  if (score.kind === 'cricket') {
    const inn = score[side];
    if (!inn) return { main: '–', sub: t('home.yetToBat') };
    const overs = inn.overs.endsWith('.0') ? inn.overs.slice(0, -2) : inn.overs;
    return { main: `${inn.runs}/${inn.wickets}`, sub: `${overs} ov${active ? ` · ${t('home.batting')}` : ''}` };
  }
  if (score.kind === 'goals') return { main: String(score[side]), sub: ' ' };
  const games = score[side];
  return { main: String(games.at(-1) ?? 0), sub: games.length > 1 ? t('home.gamesSoFar', { list: games.slice(0, -1).join(' · ') }) : ' ' };
}

function TeamBlock({ team, side, match }: { team: Team; side: Side; match: Match }) {
  const { t } = useT();
  const active = match.live?.activeSide === side;
  const { main, sub } = scoreParts(match.score, side, active, t);
  return (
    <View style={styles.block}>
      <Logo team={team} active={active} />
      <Text variant="bodyStrong" color="cardText" align="center" numberOfLines={1} style={styles.teamName} maxFontSizeMultiplier={MAXF}>
        {team.name}
      </Text>
      {/* side padding keeps the italic overhang from being clipped (Android) */}
      <Text variant="liveScoreL" color="cardText" numberOfLines={1} style={styles.score} maxFontSizeMultiplier={MAXF}>
        {main}
      </Text>
      <Text variant="caption" color="cardTextMuted" numberOfLines={1} style={styles.small} maxFontSizeMultiplier={MAXF}>
        {sub}
      </Text>
    </View>
  );
}

function StatBar({ match, home, away }: { match: Match; home: Team; away: Team }) {
  const { t } = useT();
  const pct = match.live?.statPercentHome;
  if (pct === undefined) return null;
  const title = match.sport === 'cricket' ? t('home.winProbability') : t('home.possession');
  return (
    <View style={styles.stat}>
      <View style={styles.statLabels}>
        <Text variant="microBold" color="cardTextMuted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {pct}%
        </Text>
        <Text variant="microBold" color="cardTextMuted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {title}
        </Text>
        <Text variant="microBold" color="cardTextMuted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {100 - pct}%
        </Text>
      </View>
      <View style={styles.bar} accessibilityLabel={`${title}: ${home.name} ${pct}%, ${away.name} ${100 - pct}%`}>
        <View style={{ flex: pct, backgroundColor: home.color }} />
        <View style={{ flex: 100 - pct, backgroundColor: away.color }} />
      </View>
    </View>
  );
}

const BALL: Record<string, { bg: string; fg: string }> = {
  '4': { bg: colors.lime, fg: colors.navy },
  '6': { bg: colors.navy, fg: colors.lime },
  W: { bg: colors.live, fg: colors.onNavy },
};

function RecentStrip({ match, home, away }: { match: Match; home: Team; away: Team }) {
  const { t } = useT();
  if (match.sport === 'cricket' && match.live?.thisOver?.length) {
    return (
      <View style={styles.recent}>
        <Text variant="microBold" color="cardTextMuted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {t('home.thisOver')}
        </Text>
        <View style={styles.balls}>
          {match.live.thisOver.slice(-6).map((b, i) => {
            const c = BALL[b] ?? { bg: colors.surfaceMuted, fg: colors.cardText };
            return (
              <View key={i} style={[styles.ball, { backgroundColor: c.bg }]}>
                <Text variant="microBold" style={{ color: c.fg }} maxFontSizeMultiplier={1}>
                  {b}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  }
  if (match.sport === 'football') {
    const events = match.events.filter((e) => (e.type === 'goal' || e.type === 'card') && e.player).slice(0, 3);
    if (!events.length) return null;
    return (
      <View style={styles.recent}>
        <Text variant="microBold" color="cardTextMuted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {t('home.keyEvents')}
        </Text>
        {events.map((e, i) => (
          <View key={e.id} style={[styles.event, i > 0 && styles.eventDivider]}>
            {e.type === 'goal' ? (
              <MaterialCommunityIcons name="soccer" size={12} color={colors.cardText} />
            ) : (
              <View style={styles.card} />
            )}
            <Text variant="caption" color="cardText" numberOfLines={1} style={[styles.small, styles.flex]} maxFontSizeMultiplier={MAXF}>
              {e.minute} {e.player}
            </Text>
            <Text variant="microBold" color="cardTextMuted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
              {e.side === 'home' ? home.shortName : away.shortName}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  return null;
}

/* ------------------------------ cards ------------------------------ */

/**
 * Live match card, fixed 350 pt tall. Cricket and football variants
 * (other sports use the generic layout without the recent strip).
 * Every text has numberOfLines, so content never changes the height.
 */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const ground = groundById(match.groundId);
  const round = [match.stage, ground?.area].filter(Boolean).join(' · ');
  const left = match.live?.keyStatus ?? match.statusText;
  const right = match.live?.secondaryStatus ?? t('home.matchCentre');
  const sep = match.sport === 'football' ? '–' : 'VS';
  return (
    <PressableScale
      onPress={() => onPress(match.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`Live. ${tr?.name ?? ''}. ${round}. ${home.name} versus ${away.name}. ${left}. ${match.live?.secondaryStatus ?? ''}`}
      accessibilityHint="Opens the match centre"
      style={[styles.liveCard, { width }]}
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="bodySStrong" color="cardText" numberOfLines={1} style={styles.title} maxFontSizeMultiplier={MAXF}>
            {tr?.shortName ?? tr?.name ?? match.stage}
          </Text>
          <Text variant="caption" color="cardTextMuted" numberOfLines={1} style={styles.small} maxFontSizeMultiplier={MAXF}>
            {round}
          </Text>
        </View>
        <LivePill clock={match.live?.clock} />
      </View>

      <View style={styles.teams}>
        <TeamBlock team={home} side="home" match={match} />
        <Text variant="microBold" color="cardTextMuted" style={styles.vs} maxFontSizeMultiplier={1}>
          {sep}
        </Text>
        <TeamBlock team={away} side="away" match={match} />
      </View>

      <StatBar match={match} home={home} away={away} />
      <RecentStrip match={match} home={home} away={away} />

      <View style={styles.footer}>
        <View style={[styles.chip, styles.chipNavy]}>
          <Text variant="bodySStrong" color="lime" numberOfLines={1} style={styles.chipText} maxFontSizeMultiplier={MAXF}>
            {left}
          </Text>
        </View>
        <View style={[styles.chip, styles.chipGrey]}>
          <Text variant="bodySStrong" color="cardText" numberOfLines={1} style={styles.chipText} maxFontSizeMultiplier={MAXF}>
            {right}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
});

/** "Starting soon" card (same width, 220 pt), used when nothing is live. */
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
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${tr.name}. ${t(`sports.${tr.sport}`)}, ${tr.area}. ${t('home.startsOn', { date })}. ${fee}. ${spots.text}.`}
      accessibilityHint="Opens tournament details"
      style={[styles.soonCard, { width }]}
    >
      <View style={styles.header}>
        <View style={styles.soonIcon}>
          <SportIcon sport={tr.sport} size={24} color="navy" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" color="cardText" numberOfLines={2} maxFontSizeMultiplier={MAXF}>
            {tr.name}
          </Text>
          <Text variant="caption" color="cardTextMuted" numberOfLines={1} style={styles.small} maxFontSizeMultiplier={MAXF}>
            {t(`sports.${tr.sport}`)} · {tr.area}
          </Text>
        </View>
      </View>
      <View style={styles.soonInfo}>
        <Ionicons name="calendar-outline" size={14} color={colors.cardTextSecondary} />
        <Text variant="bodySStrong" color="cardText" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {t('home.startsOn', { date })}
        </Text>
      </View>
      <Text variant="bodyS" color="cardTextSecondary" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
        {fee} · {spots.text}
      </Text>
      <View style={styles.footer}>
        <View style={[styles.chip, styles.chipNavy]}>
          <Text variant="bodySStrong" color="lime" numberOfLines={1} style={styles.chipText} maxFontSizeMultiplier={MAXF}>
            {t('home.viewDetails')}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
});

/** Loading placeholder, same size as a live card. */
export function LiveCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.liveCard, { width }]}>
      <View style={styles.header}>
        <View style={[styles.flex, { gap: 6 }]}>
          <Skeleton width="60%" height={12} />
          <Skeleton width="40%" height={10} />
        </View>
        <Skeleton width={52} height={20} r={10} />
      </View>
      <View style={styles.teams}>
        {[0, 1].map((i) => (
          <View key={i} style={[styles.block, { gap: 6 }]}>
            <Skeleton width={56} height={56} r={28} />
            <Skeleton width={80} height={12} />
            <Skeleton width={60} height={30} />
          </View>
        ))}
      </View>
      <Skeleton height={6} r={3} style={{ marginTop: 28 }} />
      <View style={styles.footer}>
        <Skeleton height={34} r={10} style={styles.flex} />
        <Skeleton height={34} r={10} style={styles.flex} />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  small: { fontSize: 10.5, lineHeight: 13 },
  liveCard: { height: LIVE_CARD_H, borderRadius: 22, backgroundColor: colors.surface, padding: 14 },
  soonCard: { height: SOON_CARD_H, borderRadius: 22, backgroundColor: colors.surface, padding: 14, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 11.5, lineHeight: 15 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.live, borderRadius: 99, paddingHorizontal: 8, height: 20 },
  teams: { marginTop: 16, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  block: { width: BLOCK, alignItems: 'center' },
  ringLime: { borderWidth: 2, borderColor: 'transparent', borderRadius: 32 },
  ringWhite: { borderWidth: 2, borderColor: 'transparent', borderRadius: 30 },
  teamName: { fontSize: 13, lineHeight: 17, marginTop: 4, alignSelf: 'stretch' },
  vs: { fontSize: 12, marginTop: 22 },
  score: { paddingHorizontal: 4 },
  stat: { marginTop: 14, gap: 4 },
  statLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden', flexDirection: 'row', gap: 2 },
  recent: { marginTop: 12, gap: 4 },
  balls: { flexDirection: 'row', gap: 6 },
  ball: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  event: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 17 },
  eventDivider: { borderTopWidth: 1, borderTopColor: colors.cardBorder },
  card: { width: 8, height: 11, borderRadius: 1.5, backgroundColor: '#F2C200' },
  footer: { marginTop: 'auto', flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  chipNavy: { backgroundColor: colors.navy },
  chipGrey: { backgroundColor: colors.surfaceMuted },
  chipText: { fontSize: 11.5 },
  soonIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  soonInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
});
