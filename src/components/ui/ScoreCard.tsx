import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { data, tournamentById, type Match, type MatchScore, type Team } from '@/data';
import { useT } from '@/i18n';
import { radius, spacing } from '@/theme';
import { Card } from './Card';
import { LiveBadge } from './LiveBadge';
import { TeamCrest } from './TeamCrest';
import { Text } from './Text';

type Side = 'home' | 'away';

/** The side that is ahead (or batting second in cricket), shown at full weight. */
function leadSide(score: MatchScore): Side | null {
  switch (score.kind) {
    case 'cricket':
      if (!score.home || !score.away) return null;
      return score.home.runs >= score.away.runs ? 'home' : 'away';
    case 'goals':
      return score.home === score.away ? null : score.home > score.away ? 'home' : 'away';
    case 'sets': {
      let h = 0;
      let a = 0;
      score.home.forEach((g, i) => {
        const o = score.away[i] ?? 0;
        if (g > o) h++;
        else if (o > g) a++;
      });
      return h === a ? null : h > a ? 'home' : 'away';
    }
  }
}

export type ScoreCardProps = {
  match: Match;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Navy scoreboard card. One line each: tournament, team A, team B, status.
 * Every score carries its unit (overs, games).
 */
export function ScoreCard({ match, onPress, style }: ScoreCardProps) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tournament = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const live = match.status === 'live';
  const lead = leadSide(match.score);
  const status = match.status === 'completed' ? match.result : match.statusText;
  const title = tournament ? (tournament.shortName ?? tournament.name) : match.stage;

  return (
    <Card
      tone="navy"
      onPress={onPress}
      style={[styles.card, style]}
      accessibilityLabel={`${live ? 'Live. ' : ''}${title ?? ''}. ${home.name} versus ${away.name}. ${status ?? ''}`}
      accessibilityHint="Opens the match centre"
    >
      <View style={styles.top}>
        <Text variant="bodySStrong" color="onNavySecondary" numberOfLines={1} style={styles.flex}>
          {title}
        </Text>
        {live ? (
          <LiveBadge />
        ) : (
          <Text variant="caption" color="onNavyMuted">
            {match.status === 'completed' ? t('labels.result') : match.statusText}
          </Text>
        )}
      </View>

      <TeamRow team={home} side="home" score={match.score} strong={lead !== 'away'} />
      <TeamRow team={away} side="away" score={match.score} strong={lead !== 'home'} />

      <View style={styles.footer}>
        <Text variant="bodyStrong" color="onNavy" numberOfLines={2}>
          {status}
        </Text>
      </View>
    </Card>
  );
}

function TeamRow({ team, side, score, strong }: { team: Team; side: Side; score: MatchScore; strong: boolean }) {
  return (
    <View style={styles.teamRow}>
      <TeamCrest team={team} size={32} />
      <Text variant="bodyStrong" color={strong ? 'onNavy' : 'onNavySecondary'} numberOfLines={1} style={styles.flex}>
        {team.name}
      </Text>
      <ScoreValue score={score} side={side} strong={strong} />
    </View>
  );
}

function ScoreValue({ score, side, strong }: { score: MatchScore; side: Side; strong: boolean }) {
  const color = strong ? 'onNavy' : 'onNavySecondary';
  if (score.kind === 'cricket') {
    const inn = score[side];
    if (!inn) return <Text variant="bodyS" color="onNavyMuted">Yet to bat</Text>;
    const overs = inn.overs.endsWith('.0') ? inn.overs.slice(0, -2) : inn.overs;
    return (
      <View style={styles.baseline}>
        <Text variant="scoreM" color={color}>
          {inn.runs}/{inn.wickets}
        </Text>
        <Text variant="caption" color="onNavyMuted">
          {overs} ov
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
    <View style={styles.baseline}>
      {games.map((g, i) => (
        <Text key={i} variant="scoreM" color={i === games.length - 1 ? color : 'onNavyMuted'} style={styles.game}>
          {g}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 34 },
  baseline: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  goal: { minWidth: 24, textAlign: 'right' },
  game: { minWidth: 24, textAlign: 'right' },
  footer: { paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.16)' },
});
