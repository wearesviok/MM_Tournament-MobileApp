import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { data, groundById, tournamentById, type Match, type MatchScore, type Team } from '@/data';
import { useT } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { Card } from './Card';
import { LiveBadge } from './LiveBadge';
import { SportIcon } from './SportIcon';
import { TeamCrest } from './TeamCrest';
import { Text } from './Text';

type Side = 'home' | 'away';

/** Which side's score is the "key" one (lime): batting side / leader / current game. */
function keySide(score: MatchScore): Side | null {
  switch (score.kind) {
    case 'cricket':
      return score.away ? 'away' : score.home ? 'home' : null;
    case 'goals':
      return score.home === score.away ? null : score.home > score.away ? 'home' : 'away';
    case 'sets': {
      const h = score.home.at(-1) ?? 0;
      const a = score.away.at(-1) ?? 0;
      return h === a ? null : h > a ? 'home' : 'away';
    }
  }
}

function winnerSide(score: MatchScore): Side | null {
  switch (score.kind) {
    case 'cricket': {
      if (!score.home || !score.away) return null;
      return score.home.runs > score.away.runs ? 'home' : score.away.runs > score.home.runs ? 'away' : null;
    }
    case 'goals':
      return score.home === score.away ? null : score.home > score.away ? 'home' : 'away';
    case 'sets': {
      let h = 0;
      let a = 0;
      score.home.forEach((g, i) => (g > (score.away[i] ?? 0) ? h++ : a++));
      return h === a ? null : h > a ? 'home' : 'away';
    }
  }
}

export type ScoreCardProps = {
  match: Match;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Navy scoreboard card: teams, score, status (over/minute/game) and venue. */
export function ScoreCard({ match, onPress, style }: ScoreCardProps) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tournament = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const ground = groundById(match.groundId);
  const live = match.status === 'live';
  const highlight = live ? keySide(match.score) : winnerSide(match.score);

  const label = `${home.name} versus ${away.name}. ${match.statusText}. ${match.result ?? ''}`;

  return (
    <Card tone="navy" onPress={onPress} style={[styles.card, style]} accessibilityLabel={label} accessibilityHint="Opens match centre">
      <View style={styles.top}>
        <View style={styles.meta}>
          <SportIcon sport={match.sport} size={16} color="onNavySecondary" />
          <Text variant="caption" color="onNavySecondary" numberOfLines={1} style={styles.metaText}>
            {[tournament?.name, match.stage].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {live ? (
          <LiveBadge size="sm" />
        ) : (
          <Text variant="overline" color="onNavyMuted">
            {match.statusText}
          </Text>
        )}
      </View>

      <TeamRow team={home} side="home" match={match} highlight={highlight === 'home'} live={live} />
      <TeamRow team={away} side="away" match={match} highlight={highlight === 'away'} live={live} />

      <View style={styles.footer}>
        <Text variant="bodySStrong" color={live ? 'onNavy' : 'onNavySecondary'} numberOfLines={1} style={styles.flex}>
          {match.status === 'completed' ? match.result : match.statusText}
        </Text>
        {ground && (
          <View style={styles.venue}>
            <Ionicons name="location-sharp" size={12} color={colors.onNavyMuted} />
            <Text variant="caption" color="onNavyMuted" numberOfLines={1}>
              {ground.area}
            </Text>
          </View>
        )}
      </View>
      {match.score.kind === 'cricket' && match.score.target && live && (
        <Text variant="caption" color="onNavyMuted" style={styles.target}>
          {t('scoreCard.target', { n: match.score.target })}
        </Text>
      )}
    </Card>
  );
}

function TeamRow({ team, side, match, highlight, live }: { team: Team; side: Side; match: Match; highlight: boolean; live: boolean }) {
  const scoreColor = highlight ? (live ? 'lime' : 'onNavy') : live ? 'onNavy' : 'onNavySecondary';
  return (
    <View style={styles.teamRow}>
      <TeamCrest team={team} size={30} />
      <Text variant="bodyStrong" color={highlight || live ? 'onNavy' : 'onNavySecondary'} numberOfLines={1} style={styles.flex}>
        {team.name}
      </Text>
      <ScoreValue score={match.score} side={side} color={scoreColor} live={live} />
    </View>
  );
}

function ScoreValue({ score, side, color, live }: { score: MatchScore; side: Side; color: 'lime' | 'onNavy' | 'onNavySecondary'; live: boolean }) {
  if (score.kind === 'cricket') {
    const inn = score[side];
    if (!inn) return <Text variant="bodyS" color="onNavyMuted">Yet to bat</Text>;
    return (
      <View style={styles.cricket}>
        <Text variant="scoreM" color={color}>
          {inn.runs}/{inn.wickets}
        </Text>
        <Text variant="caption" color="onNavyMuted">
          ({inn.overs})
        </Text>
      </View>
    );
  }
  if (score.kind === 'goals') {
    return (
      <Text variant="scoreM" color={color} style={styles.goal}>
        {score[side]}
      </Text>
    );
  }
  const games = score[side];
  if (games.length === 0) return <Text variant="bodyS" color="onNavyMuted">–</Text>;
  return (
    <View style={styles.sets}>
      {games.map((g, i) => {
        const current = live && i === games.length - 1;
        return (
          <Text key={i} variant="scoreM" color={current ? color : 'onNavySecondary'} style={styles.set}>
            {g}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.sm + 2, borderRadius: radius.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  metaText: { flex: 1 },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 32 },
  flex: { flex: 1, minWidth: 0 },
  cricket: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  goal: { minWidth: 24, textAlign: 'right' },
  sets: { flexDirection: 'row', gap: spacing.md },
  set: { minWidth: 22, textAlign: 'right' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
    paddingTop: spacing.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  venue: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '45%' },
  target: { marginTop: -4 },
});
