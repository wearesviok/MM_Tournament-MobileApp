import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { ch } from '@/theme';
import { byDay } from '../tournament/hubModel';
import { Days, ResultRow, useAllMyTeamNames } from '../tournament/TournamentHubScreen';
import { finishedMatches, matchName, type Catalog } from './model';
import { openPlayer, PlayerAvatar, SIDE, useMore } from './parts';

/** Tournaments page, behind its own button: players of the match or the latest results, following the page's sport and search. */
export function RecentResults({ view, c, sport, q }: { view: 'potm' | 'recent'; c: Catalog; sport?: string; q: string }) {
  const { t } = useT();
  const mine = useAllMyTeamNames();
  const done = finishedMatches(c, sport, q);
  const best = done.filter((m) => m.playerOfMatchId && c.players.has(m.playerOfMatchId)).slice(0, 8);
  const { shown, more } = useMore(done, 4);
  if (!(view === 'potm' ? best : done).length)
    return (
      <View style={styles.wrap}>
        <EmptyState icon={view === 'potm' ? 'star-outline' : 'trophy-outline'} title={t('highlights.noResults')} body={t('highlights.noResultsBody')} />
      </View>
    );
  if (view === 'recent')
    return (
      <View style={styles.wrap}>
        <Days days={byDay(shown)}>{(m) => <ResultRow key={m.id} m={m} mine={mine} note={m.tournamentId ? c.tournaments.get(m.tournamentId)?.name : undefined} />}</Days>
        {more}
      </View>
    );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.lane}>
      {best.map((m) => {
        const x = c.players.get(m.playerOfMatchId!)!;
        const match = matchName(m, c.teamName);
        return (
          <Pressable key={m.id} onPress={() => openPlayer(x.p.id)} accessibilityRole="button" accessibilityLabel={`${x.p.displayName}, ${match}`} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            <PlayerAvatar x={x} size={60} />
            <T size={14.5} w={800} color={ch.navy} align="center" numberOfLines={1} style={styles.name}>
              {x.p.displayName}
            </T>
            <T size={12} lh={16} w={600} color={ch.muted} align="center" numberOfLines={2} style={styles.match}>
              {match}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: SIDE, paddingBottom: 12 },
  lane: { paddingHorizontal: SIDE, gap: 12, paddingBottom: 12 },
  card: { width: 156, borderRadius: 20, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, padding: 14, alignItems: 'center' },
  pressed: { opacity: 0.75 },
  name: { marginTop: 9 },
  match: { marginTop: 3 },
});
