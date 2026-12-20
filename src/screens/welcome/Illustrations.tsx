import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { SportIcon } from '@/components/ui/SportIcon';
import { Text } from '@/components/ui/Text';
import type { Sport } from '@/data/types';
import { colors, palette, radius, shadow, spacing } from '@/theme';

/** Faint pitch markings, echoing the splash (navy panel background). */
export function PitchBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice">
        <Rect x="14" y="14" width="272" height="272" rx="4" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
        <Path d="M14 150H106M194 150H286" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
        <Circle cx="150" cy="150" r="44" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
        <Path d="M105 14V60H195V14M105 286V240H195V286" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1.5} />
      </Svg>
    </View>
  );
}

/* Sports Passport: a blank passport card (drawing only, no player's data). */
export function PassportArt() {
  return (
    <View style={styles.center}>
      <View style={styles.passport}>
        <View style={styles.passportHead}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={28} color={colors.navy} />
          </View>
          <View style={styles.flex}>
            <Text variant="h2">Your name</Text>
            <Text variant="caption" color="textSecondary">
              Athlete · Verified results
            </Text>
          </View>
        </View>
        <View style={styles.stats}>
          {['Matches', 'Tournaments', 'Awards'].map((l) => (
            <View key={l} style={styles.stat}>
              <Text variant="scoreM">–</Text>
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
