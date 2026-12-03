import Ionicons from '@expo/vector-icons/Ionicons';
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
import { data, groundById, tournamentById, type Match, type Team } from '@/data';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { DIGIT_GAP, ScoreDigitTiles } from './ScoreDigitTiles';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

const MAXF = 1.2;
const CARD_PAD = 16;
const CENTER_GAP = 10;

/** Small pulsing dot (static under Reduce Motion). */
export function LiveDot({ size = 6, color = colors.lime }: { size?: number; color?: string }) {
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

function Logo({ team, deep, active }: { team: Team; deep: boolean; active: boolean }) {
  return (
    <View style={[styles.ringLime, active && styles.ringLimeOn]}>
      <View style={[styles.ringWhite, active && styles.ringWhiteOn]}>
        <View style={[styles.logo, deep && styles.logoDeep]}>
          <Text variant="v2SmallBold" color="onBlue" style={styles.logoText} numberOfLines={1} maxFontSizeMultiplier={1}>
            {team.shortName}
          </Text>
        </View>
      </View>
    </View>
  );
}

type Side = 'home' | 'away';

function SideScore({ match, side, team, tileW }: { match: Match; side: Side; team: Team; tileW: number }) {
  const { t } = useT();
  const s = match.score;
  const active = match.live?.activeSide === side;
  let tiles = null;
  let sub = ' ';
  if (s.kind === 'cricket') {
    const inn = s[side];
    if (inn) {
      tiles = <ScoreDigitTiles tileW={tileW} value={String(inn.runs)} wickets={inn.wickets} label={`${team.name} ${inn.runs} for ${inn.wickets}`} />;
      const overs = inn.overs.endsWith('.0') ? inn.overs.slice(0, -2) : inn.overs;
      sub = `${t('home.overs', { n: overs })}${active ? ` · ${t('home.batting')}` : ''}`;
    } else {
      sub = '–';
    }
  } else if (s.kind === 'goals') {
    tiles = <ScoreDigitTiles tileW={tileW} value={String(s[side])} single label={`${team.name} ${s[side]}`} />;
    sub = side === 'home' ? (match.live?.clock ?? ' ') : ' ';
  } else {
    const pts = s[side].at(-1) ?? 0;
    tiles = <ScoreDigitTiles tileW={tileW} value={String(pts)} single label={`${team.name} ${pts}`} />;
    sub = s[side].length > 1 ? s[side].slice(0, -1).join(' · ') : ' ';
  }
  return (
    <View style={[styles.sideScore, side === 'away' && styles.right]}>
      {tiles}
      <Text variant="v2Meta" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
        {sub}
      </Text>
    </View>
  );
}

/**
 * v2 live card (white): tournament + LIVE pill · teams with VS · lime digit
 * score tiles · overs / minute · footer status. Overs appear once (in the
 * sub-line); the footer carries the key status.
 */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const ground = groundById(match.groundId);
  const sub = [match.stage, ground?.area].filter(Boolean).join(' · ');
  const status = match.live?.keyStatus ?? match.statusText;
  // Size the digit tiles so both sides fill the scores row (max 40 pt).
  const count = (side: Side) => {
    const sc = match.score;
    if (sc.kind === 'cricket') return sc[side] ? String(sc[side]!.runs).length + 1 : 1;
    return 1;
  }
  const nH = count('home');
  const nA = count('away');
  const inner = width - CARD_PAD * 2 - 2;
  const tileW = Math.min(40, Math.floor((inner - CENTER_GAP - (nH - 1 + nA - 1) * DIGIT_GAP) / (nH + nA)));
  return (
    <PressableScale
      onPress={() => onPress(match.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`Live. ${tr?.name ?? ''}. ${sub}. ${home.name} versus ${away.name}. ${status}`}
      accessibilityHint="Opens the match centre"
      style={[styles.card, { width }]}
    >
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant="v2Name" color="ink" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
            {tr?.shortName ?? tr?.name ?? match.stage}
          </Text>
          <Text variant="v2Meta" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
            {sub}
          </Text>
        </View>
        <View style={styles.livePill}>
          <LiveDot />
          <Text variant="v2BodyBold" color="lime" numberOfLines={1} maxFontSizeMultiplier={1}>
            {t('common.live').charAt(0) + t('common.live').slice(1).toLowerCase()}
          </Text>
        </View>
      </View>

      <View style={styles.teams}>
        <View style={styles.team}>
          <Logo team={home} deep={false} active={match.live?.activeSide === 'home'} />
          <Text variant="v2BodyBold" color="ink" numberOfLines={2} style={styles.flex} maxFontSizeMultiplier={MAXF}>
            {home.name}
          </Text>
        </View>
        <View style={styles.vs}>
          <Text variant="v2SmallBold" color="blueDeep" maxFontSizeMultiplier={1}>
            VS
          </Text>
        </View>
        <View style={[styles.team, styles.teamRight]}>
          <Text variant="v2BodyBold" color="ink" numberOfLines={2} align="right" style={styles.flex} maxFontSizeMultiplier={MAXF}>
            {away.name}
          </Text>
          <Logo team={away} deep active={match.live?.activeSide === 'away'} />
        </View>
      </View>

      <View style={styles.scores}>
        <SideScore match={match} side="home" team={home} tileW={tileW} />
        <SideScore match={match} side="away" team={away} tileW={tileW} />
      </View>

      <View style={styles.footer}>
        <Text variant="v2BodyBold" color="blue" numberOfLines={1} style={styles.flex} maxFontSizeMultiplier={MAXF}>
          {status}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.blue} />
      </View>
    </PressableScale>
  );
});

/** Loading placeholder: same layout. */
export function LiveCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, { width }]}>
      <View style={styles.head}>
        <View style={[styles.flex, { gap: 5 }]}>
          <Skeleton width="55%" height={12} />
          <Skeleton width="40%" height={9} />
        </View>
        <Skeleton width={56} height={24} r={12} />
      </View>
      <View style={styles.teams}>
        <Skeleton width={110} height={30} r={15} />
        <Skeleton width={24} height={24} r={12} />
        <Skeleton width={110} height={30} r={15} />
      </View>
      <View style={styles.scores}>
        <Skeleton width={126} height={38} r={8} />
        <Skeleton width={126} height={38} r={8} />
      </View>
      <View style={styles.footer}>
        <Skeleton width="60%" height={12} />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: CARD_PAD },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.blue, borderRadius: 99, paddingHorizontal: 12, height: 28 },
  teams: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  team: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  teamRight: { justifyContent: 'flex-end' },
  ringLime: { borderRadius: 25, borderWidth: 2, borderColor: colors.transparent },
  ringLimeOn: { borderColor: colors.lime },
  ringWhite: { borderRadius: 23, borderWidth: 2, borderColor: colors.transparent },
  ringWhiteOn: { borderColor: colors.surface },
  logo: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  logoDeep: { backgroundColor: colors.blueDeep },
  logoText: { fontSize: 11 },
  vs: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  scores: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between', gap: CENTER_GAP },
  sideScore: { gap: 6 },
  right: { alignItems: 'flex-end' },
  footer: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
