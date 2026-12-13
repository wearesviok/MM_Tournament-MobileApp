import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MATCH_STATUS_LABEL, sportConfig } from '@/organise/config';
import type { Match, PointsTable } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Pill, sq } from '@/screens/squad/kit';
import { dateLabel } from './kit';

type Tone = 'lime' | 'navy' | 'grey' | 'green' | 'amber' | 'red';
const STATUS_TONE: Record<Match['status'], Tone> = { scheduled: 'grey', upcoming: 'navy', live: 'red', completed: 'green', postponed: 'amber', cancelled: 'red' };

export const sideName = (names: Record<string, string>, id: string | null) => (id ? (names[id] ?? 'TBD') : 'TBD');
export const scoreText = (m: Match, sport: string) => {
  if (!m.score) return null;
  const overs = sportConfig(sport)?.scoring.overs;
  const side = (n: number, o?: number | null) => `${n}${overs && o ? ` (${o})` : ''}`;
  return `${side(m.score.home, m.score.homeOvers)} – ${side(m.score.away, m.score.awayOvers)}`;
};

/** One fixture / result row. `names` maps entry ids to team names. */
export function MatchRow({ m, names, sport, onPress, mine }: { m: Match; names: Record<string, string>; sport: string; onPress?: () => void; mine?: string | null }) {
  const home = sideName(names, m.homeId);
  const away = m.awayId ? sideName(names, m.awayId) : m.summary === 'Bye' ? 'Bye' : 'TBD';
  const score = m.status === 'live' && m.live ? `${m.live.home} – ${m.live.away}` : scoreText(m, sport);
  const label = m.status === 'completed' && !m.confirmed ? 'Provisional' : MATCH_STATUS_LABEL[m.status];
  const strong = (id: string | null) => (m.winnerId && m.winnerId === id ? 900 : 700);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${m.code}, ${home} versus ${away}, ${label}${score ? `, ${score}` : ''}`}
      style={[styles.match, (mine === m.homeId || mine === m.awayId) && !!mine && styles.mine]}
    >
      <View style={styles.matchTop}>
        <T size={11.5} w={800} color={sq.muted}>
          {m.code} · {m.roundLabel}
        </T>
        <Pill label={label} tone={m.status === 'completed' && !m.confirmed ? 'amber' : STATUS_TONE[m.status]} icon={m.status === 'live' ? 'radio' : undefined} />
      </View>
      <View style={styles.teams}>
        <T size={14.5} w={strong(m.homeId)} color={sq.text} numberOfLines={1} style={styles.flex}>
          {home}
        </T>
        <T size={15} w={900} color={m.status === 'live' ? sq.red : sq.text} style={styles.score}>
          {score ?? 'vs'}
        </T>
        <T size={14.5} w={strong(m.awayId)} color={sq.text} numberOfLines={1} align="right" style={styles.flex}>
          {away}
        </T>
      </View>
      <T size={12} color={sq.muted} numberOfLines={1}>
        {m.summary === 'Bye' ? `${home} goes through` : `${dateLabel(m.date)}${m.time ? ` · ${m.time}` : ''}${m.venueName ? ` · ${m.venueName}` : ''}`}
        {m.status === 'live' && m.live?.note ? ` · ${m.live.note}` : ''}
      </T>
      {m.summary && m.summary !== 'Bye' ? (
        <T size={12.5} color={sq.text} lh={17}>
          {m.summary}
        </T>
      ) : null}
    </Pressable>
  );
}

/** The standings, one block per group. Shows the sport's own tie-break column. */
export function TableView({ table, sport, highlight }: { table: PointsTable; sport: string; highlight?: string | null }) {
  const tb = sportConfig(sport)?.scoring.tieBreakShort ?? 'Diff';
  const cols = ['P', 'W', 'D', 'L', tb, 'Pts'];
  return (
    <View style={styles.gap12}>
      {table.map((g) => (
        <View key={g.group ?? 'all'} style={styles.table}>
          {g.group ? (
            <T size={13} w={800} color={sq.text} style={styles.groupTitle}>
              Group {g.group}
            </T>
          ) : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tableInner}>
            <View>
              <View style={[styles.tr, styles.th]}>
                <T size={11.5} w={800} color={sq.muted} style={styles.posCol}>
                  #
                </T>
                <T size={11.5} w={800} color={sq.muted} style={styles.teamCol}>
                  Team
                </T>
                {cols.map((c) => (
                  <T key={c} size={11.5} w={800} color={sq.muted} align="center" style={c === tb ? styles.tbCol : styles.numCol}>
                    {c}
                  </T>
                ))}
              </View>
              {g.rows.map((r, i) => (
                <View key={r.entryId} style={[styles.tr, highlight === r.entryId && styles.mine]} accessibilityLabel={`${i + 1}. ${r.name}, ${r.points} points`}>
                  <T size={13} w={800} color={sq.text} style={styles.posCol}>
                    {i + 1}
                  </T>
                  <T size={13} w={700} color={sq.text} numberOfLines={1} style={styles.teamCol}>
                    {r.name}
                  </T>
                  {[r.played, r.won, r.drawn, r.lost, r.tieBreak > 0 && tb !== 'SR' ? `+${r.tieBreak}` : r.tieBreak, r.points].map((v, k) => (
                    <T key={k} size={13} w={k === 5 ? 900 : 600} color={sq.text} align="center" style={k === 4 ? styles.tbCol : styles.numCol}>
                      {String(v)}
                    </T>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  gap12: { gap: 12 },
  match: { backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1, borderColor: sq.border, padding: 12, gap: 6 },
  mine: { borderColor: sq.navy, backgroundColor: '#F6FFD0' },
  matchTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  teams: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  score: { minWidth: 64, textAlign: 'center' },
  table: { backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1, borderColor: sq.border, overflow: 'hidden' },
  groupTitle: { paddingHorizontal: 12, paddingTop: 10 },
  tableInner: { flexGrow: 1 },
  tr: { flexDirection: 'row', alignItems: 'center', minHeight: 40, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: sq.border },
  th: { borderTopWidth: 0, minHeight: 34 },
  posCol: { width: 24 },
  teamCol: { width: 108 },
  numCol: { width: 28 },
  tbCol: { width: 46 },
});
