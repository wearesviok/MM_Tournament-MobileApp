import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ScoreCard } from '@/components/ui/ScoreCard';
import { SportIcon } from '@/components/ui/SportIcon';
import { Text } from '@/components/ui/Text';
import type { Match, Sport } from '@/data/types';
import { matches } from '@/mocks/matches';
import { colors, palette, radius, shadow, spacing } from '@/theme';

/** Faint pitch markings, echoing the splash (navy panel background). */
export function PitchBackdrop() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Rect x="14" y="14" width="272" height="272" rx="4" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
      <Path d="M14 150H106M194 150H286" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
      <Circle cx="150" cy="150" r="44" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
      <Path d="M105 14V60H195V14M105 286V240H195V286" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
    </Svg>
  );
}

/* 1 · Play tournaments: a knockout bracket with the winner's path in lime. */
export function TournamentsArt() {
  const line = 'rgba(255,255,255,0.28)';
  return (
    <View style={styles.center}>
      <Svg width={260} height={190} viewBox="0 0 260 190">
        {/* quarter-finals → semis → final */}
        <Path d="M10 20H50V50H90M10 80H50V50" fill="none" stroke={palette.lime500} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M10 110H50V140H90M10 170H50V140" fill="none" stroke={line} strokeWidth={2} />
        <Path d="M90 50H120V95H160" fill="none" stroke={palette.lime500} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M90 140H120V95" fill="none" stroke={line} strokeWidth={2} />
        <Path d="M250 20H210V50H170M250 80H210V50M250 110H210V140H170M250 170H210V140M170 50H140V95M170 140H140V95H160" fill="none" stroke={line} strokeWidth={2} />
        {[20, 80, 110, 170].map((y) => (
          <Circle key={`l${y}`} cx="10" cy={y} r="5" fill={y < 100 ? palette.lime500 : line} />
        ))}
        {[20, 80, 110, 170].map((y) => (
          <Circle key={`r${y}`} cx="250" cy={y} r="5" fill={line} />
        ))}
      </Svg>
      <View style={styles.trophy}>
        <MaterialCommunityIcons name="trophy" size={44} color={colors.navy} />
      </View>
      <View style={styles.sportRow}>
        {(['cricket', 'football', 'badminton', 'pickleball'] as Sport[]).map((s) => (
          <View key={s} style={styles.sportDot}>
            <SportIcon sport={s} size={18} color="onNavy" />
          </View>
        ))}
      </View>
    </View>
  );
}

/* 2 · Follow live scores: real ScoreCards from the mock feed. */
export function LiveScoresArt({ width }: { width: number }) {
  const live = matches.filter((m) => m.status === 'live');
  const front = live[0] as Match;
  const back = live[1] as Match;
  const cardW = Math.min(width - spacing.xxxl, 320);
  return (
    <View style={styles.center}>
      <View style={[styles.backCard, { width: cardW - 24 }]}>
        <ScoreCard match={back} />
      </View>
      <ScoreCard match={front} style={[{ width: cardW }, styles.frontCard]} />
      <View style={styles.notif}>
        <Ionicons name="notifications" size={14} color={colors.navy} />
        <Text variant="caption" numberOfLines={1}>
          {front.events.find((e) => e.type === 'boundary')?.text}
        </Text>
      </View>
    </View>
  );
}

/* 3 · Sports Passport: the verified profile card. */
export function PassportArt() {
  return (
    <View style={styles.center}>
      <View style={styles.passport}>
        <View style={styles.passportHead}>
          <View style={styles.avatar}>
            <Text variant="h2" color="onLime">
              AT
            </Text>
          </View>
          <View style={styles.flex}>
            <View style={styles.nameRow}>
              <Text variant="h2">Arun Thomas</Text>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} accessibilityLabel="Verified" />
            </View>
            <Text variant="caption" color="textSecondary">
              MM-482913 · Athlete · Kakkanad
            </Text>
          </View>
        </View>
        <View style={styles.stats}>
          {[
            ['64', 'Matches'],
            ['11', 'Tournaments'],
            ['6', 'Awards'],
          ].map(([n, l]) => (
            <View key={l} style={styles.stat}>
              <Text variant="scoreM">{n}</Text>
              <Text variant="caption" color="textSecondary">
                {l}
              </Text>
            </View>
          ))}
        </View>
        <View style={styles.stamps}>
          {(['cricket', 'football', 'badminton'] as Sport[]).map((s, i) => (
            <View key={s} style={[styles.stamp, i === 0 && styles.stampOn, { transform: [{ rotate: `${[-8, 6, -3][i]}deg` }] }]}>
              <SportIcon sport={s} size={22} color={i === 0 ? 'onLime' : 'navy'} />
            </View>
          ))}
          <View style={styles.flex} />
          <Text variant="overline" color="textMuted">
            Sports Passport
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  trophy: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: palette.lime500,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 0px 32px rgba(215,255,0,0.45)',
  },
  sportRow: { position: 'absolute', bottom: spacing.lg, flexDirection: 'row', gap: spacing.sm },
  sportDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backCard: { position: 'absolute', top: '11%', opacity: 0.4, transform: [{ scale: 0.9 }] },
  frontCard: { marginTop: 56, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  notif: {
    position: 'absolute',
    bottom: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    height: 32,
    boxShadow: shadow.raised,
  },
  passport: {
    width: '86%',
    maxWidth: 320,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.lg,
    boxShadow: shadow.raised,
  },
  passportHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: palette.lime500, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stats: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSunken,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  stat: { flex: 1, alignItems: 'center' },
  stamps: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stamp: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.navy,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampOn: { backgroundColor: palette.lime500, borderColor: palette.lime500, borderStyle: 'solid' },
});
