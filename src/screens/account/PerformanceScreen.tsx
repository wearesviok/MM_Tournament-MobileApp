import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fill } from '@/account/format';
import { monthlyTrend, performanceReport, sportStats, type TrendMonth } from '@/account/performance';
import { dayKey, hasDraws, type Report } from '@/account/report';
import { useT } from '@/i18n';
import { loadPerformance, type PerformanceData } from '@/services/accountPages';
import type { SessionUser } from '@/services/auth.model';
import type { MyRanking } from '@/squad/types';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, EmptyBlock, SectionHead, TabChips, usePageLoad } from './kit';
import { NavyCard, Row } from './pageParts';
import { sportLabel } from './SportsScreen';

/** My Account › My Performance: the main page's verified results, by sport. */
export function PerformanceScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const P = dict.account.performance;
  const load = usePageLoad(`performance:${user.id}`, () => loadPerformance(user), user.sports.map((s) => s.sport).join(','));
  const [picked, setPicked] = useState('all');
  const d = load.data;
  const tab = d?.sports.includes(picked) ? picked : 'all';
  return (
    <AccountPage title={P.title} load={load}>
      {d ? (
        <>
          {d.sports.length ? (
            <TabChips tabs={[{ key: 'all', label: P.all }, ...d.sports.map((s) => ({ key: s, label: sportLabel(s) }))]} value={tab} onChange={setPicked} />
          ) : null}
          <Body key={tab} d={d} sport={tab} />
        </>
      ) : null}
    </AccountPage>
  );
}

function Body({ d, sport }: { d: PerformanceData; sport: string }) {
  const { dict } = useT();
  const P = dict.account.performance;
  const today = dayKey(new Date());
  const r = performanceReport(d.record, sport, today);
  const name = sport === 'all' ? '' : sportLabel(sport);
  const ranks = d.rankings.filter((x) => sport === 'all' || x.sport === sport);
  if (!r.played) {
    return (
      <>
        <EmptyBlock
          icon="stats-chart-outline"
          title={sport === 'all' ? P.empty : fill(P.emptySport, { sport: name.toLowerCase() })}
          sub={P.emptySub}
          action={P.find}
          onAction={() => router.push('/challenge/new')}
        />
        {sport !== 'all' ? <Ranking rows={ranks} shown={d.rankingShown} /> : null}
      </>
    );
  }
  const stats = sportStats(d.record, sport);
  return (
    <>
      <Summary r={r} draws={sport === 'all' ? r.drawn > 0 || d.sports.some(hasDraws) : hasDraws(sport)} />
      {sport === 'all' ? <Trend months={monthlyTrend(d.record, today)} /> : null}
      {stats.length ? (
        <>
          <SectionHead title={sport === 'all' ? P.statsAll : fill(P.stats, { sport: name })} />
          <View style={st.grid}>
            {stats.map((s) => (
              <View key={s.key} style={st.cell} accessible accessibilityLabel={`${P.stat[s.key]}: ${s.value}`}>
                <AT size={27} w={800} condensed maxFontSizeMultiplier={1.3}>
                  {s.value}
                </AT>
                <AT size={13} color={ac.text2} lh={1.2} style={st.center}>
                  {P.stat[s.key]}
                </AT>
              </View>
            ))}
          </View>
        </>
      ) : null}
      <Ranking rows={ranks} shown={d.rankingShown} />
      <AT size={13} color={ac.text2} style={st.footer}>
        {P.footer}
      </AT>
    </>
  );
}

function Summary({ r, draws }: { r: Report; draws: boolean }) {
  const { dict } = useT();
  const P = dict.account.performance;
  const words = [
    { n: r.won, text: r.won === 1 ? P.win : fill(P.wins, { n: r.won }), color: ac.lime },
    ...(draws ? [{ n: r.drawn, text: r.drawn === 1 ? P.draw : fill(P.draws, { n: r.drawn }), color: ac.white as string }] : []),
    { n: r.lost, text: r.lost === 1 ? P.loss : fill(P.losses, { n: r.lost }), color: ac.onNavyMuted as string },
  ];
  return (
    <NavyCard>
      <View
        accessible
        accessibilityLabel={`${r.winRate ?? 0}% ${P.winPercentage}. ${r.played === 1 ? P.playedOne : fill(P.played, { n: r.played })}. ${words.map((w) => w.text).join(', ')}`}
      >
        <View style={st.sumTop}>
          <View>
            <AT size={54} w={800} condensed color={ac.lime} lh={1} maxFontSizeMultiplier={1.3}>
              {`${r.winRate ?? 0}%`}
            </AT>
            <AT size={14} color={ac.onNavyMuted}>
              {P.winPercentage}
            </AT>
          </View>
          <View style={st.right}>
            <AT size={32} w={800} condensed color={ac.white} maxFontSizeMultiplier={1.3}>
              {r.played}
            </AT>
            <AT size={14} color={ac.onNavyMuted}>
              {r.played === 1 ? P.matchPlayed : P.matchesPlayed}
            </AT>
          </View>
        </View>
        <View style={st.bar}>
          {words.map((w, i) => (w.n ? <View key={i} style={{ flex: w.n, backgroundColor: i === words.length - 1 ? ac.icon : w.color }} /> : null))}
        </View>
        <View style={st.words}>
          {words.map((w) => (
            <AT key={w.text} size={14} w={700} color={w.color}>
              {w.text}
            </AT>
          ))}
        </View>
      </View>
    </NavyCard>
  );
}

const BAR_H = 96;
/** Six months: all played in tint, won in navy in front, "won/played" above. */
function Trend({ months }: { months: TrendMonth[] }) {
  const { dict } = useT();
  const A = dict.account;
  const P = A.performance;
  const max = Math.max(1, ...months.map((m) => m.played));
  const spoken = fill(P.trendA11y, {
    list: months.map((m) => fill(m.played ? P.trendMonth : P.trendNone, { month: A.months[m.month]!, won: m.won, played: m.played })).join(', '),
  });
  return (
    <>
      <SectionHead
        title={P.trend}
        right={
          <AT size={13} color={ac.text2}>
            {P.last6}
          </AT>
        }
      />
      <Card pad>
        <View style={st.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[st.dot, { backgroundColor: ac.navy }]} />
          <AT size={12} color={ac.text2}>
            {P.legendWon}
          </AT>
          <View style={[st.dot, { backgroundColor: ac.segOff }]} />
          <AT size={12} color={ac.text2}>
            {P.legendOther}
          </AT>
        </View>
        <View style={st.chart} accessible accessibilityRole="image" accessibilityLabel={spoken}>
          {months.map((m) => (
            <View key={m.key} style={st.col}>
              <AT size={13} w={700} maxFontSizeMultiplier={1.2}>
                {m.played ? `${m.won}/${m.played}` : '–'}
              </AT>
              <View style={st.colBar}>
                <View style={[st.played, { height: Math.max(m.played ? 6 : 2, (m.played / max) * BAR_H) }]}>
                  <View style={[st.won, { height: `${m.played ? (m.won / m.played) * 100 : 0}%` }]} />
                </View>
              </View>
              <AT size={12} color={ac.text2} maxFontSizeMultiplier={1.2}>
                {A.monthsShort[m.month]}
              </AT>
            </View>
          ))}
        </View>
      </Card>
    </>
  );
}

function Ranking({ rows, shown }: { rows: MyRanking[]; shown: boolean }) {
  const { dict } = useT();
  const P = dict.account.performance;
  if (!rows.length) return null;
  const ranked = rows.filter((r) => r.rank !== null);
  // One line per sport that needs more matches (both areas need the same number).
  const waiting = rows.filter((r) => r.matchesNeeded > 0 && r.scope === 'city');
  const change = (r: MyRanking) => (r.change === 'new' ? P.newRank : !r.change ? P.same : fill(r.change > 0 ? P.up : P.down, { n: Math.abs(r.change) }));
  return (
    <>
      <SectionHead title={P.ranking} sub={shown && ranked.length ? P.changeNote : undefined} />
      {!shown ? (
        <Card pad style={st.off}>
          <AT size={14} color={ac.text2} lh={1.4}>
            {P.rankOff}
          </AT>
          <Btn label={P.openSettings} kind="tint" small onPress={() => router.push('/profile/settings')} />
        </Card>
      ) : (
        <Card>
          {ranked.map((r, i) => {
            const area = r.scope === 'district' ? fill(P.district, { name: r.area }) : r.area;
            return (
              <Row
                key={`${r.sport}-${r.scope}`}
                left={
                  <AT size={24} w={800} condensed style={st.rank} maxFontSizeMultiplier={1.3}>
                    {`#${r.rank}`}
                  </AT>
                }
                title={sportLabel(r.sport)}
                sub={area}
                a11y={`${sportLabel(r.sport)}, ${area}: #${r.rank}. ${change(r)}`}
                right={
                  <View style={[st.change, (r.change === 'new' || Number(r.change) > 0) && st.changeUp]}>
                    <AT size={12} w={700}>
                      {change(r)}
                    </AT>
                  </View>
                }
                last={i === ranked.length - 1 && !waiting.length}
              />
            );
          })}
          {waiting.map((r, i) => (
            <Row
              key={`w-${r.sport}`}
              title={fill(r.matchesNeeded === 1 ? P.needOne : P.needMore, { n: r.matchesNeeded, sport: sportLabel(r.sport).toLowerCase() })}
              last={i === waiting.length - 1}
            />
          ))}
        </Card>
      )}
    </>
  );
}

const st = StyleSheet.create({
  center: { textAlign: 'center' },
  right: { alignItems: 'flex-end' },
  sumTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  bar: { flexDirection: 'row', gap: 3, height: 12, borderRadius: 6, overflow: 'hidden', marginTop: 16 },
  words: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  cell: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 84,
    backgroundColor: ac.white,
    borderWidth: 1,
    borderColor: ac.border,
    borderRadius: 16,
    boxShadow: ac.card,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  chart: { flexDirection: 'row', gap: 8 },
  col: { flex: 1, alignItems: 'center', gap: 5 },
  colBar: { height: BAR_H, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  played: { width: '74%', maxWidth: 38, borderRadius: 7, backgroundColor: ac.segOff, overflow: 'hidden', justifyContent: 'flex-end' },
  won: { width: '100%', backgroundColor: ac.navy },
  rank: { minWidth: 50 },
  change: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: ac.tint },
  changeUp: { backgroundColor: ac.lime },
  off: { gap: 12, alignItems: 'flex-start' },
  footer: { textAlign: 'center', marginTop: 4 },
});
