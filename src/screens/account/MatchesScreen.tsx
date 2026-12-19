import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { fill, shortDate, whenText } from '@/account/format';
import { daysUntil, directionsUrl, initials, matchTabs, type MatchesTab } from '@/account/lists';
import { dayKey, type PlayerMatch, type ScheduledMatch } from '@/account/report';
import { OfflineError } from '@/data/DataService';
import { useT } from '@/i18n';
import { loadAccount } from '@/services/account';
import type { SessionUser } from '@/services/auth.model';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, Divider, EmptyBlock, Pill, SectionHead, TabChips, usePageLoad } from './kit';
import { sportLabel } from './SportsScreen';

/** The challenge or tournament a match belongs to; null when there is no page for it (then no link shows). */
const matchPage = (m: { challengeId?: string; tournamentId?: string }) =>
  m.challengeId
    ? () => router.push({ pathname: '/challenge/[id]', params: { id: m.challengeId! } })
    : m.tournamentId
      ? () => router.push({ pathname: '/tournament/[id]', params: { id: m.tournamentId! } })
      : null;
const openDirections = (venue: string) => Linking.openURL(directionsUrl(venue)).catch(() => {});

/** My Account › My Matches: Upcoming, Live, Completed (verified results only count). */
export function MatchesScreen({ user }: { user: SessionUser }) {
  const { tab: initial } = useLocalSearchParams<{ tab?: MatchesTab }>();
  const { dict } = useT();
  const M = dict.account.matches;
  const [tab, setTab] = useState<MatchesTab>(initial === 'live' || initial === 'completed' ? initial : 'upcoming');
  const load = usePageLoad(
    `matches:${user.id}`,
    async () => {
      const r = await loadAccount(user);
      // The account's own offline copy: show this page's last saved copy (with the offline note) instead.
      if (r.stale) throw new OfflineError();
      return r.data.record;
    },
    user.sports.map((s) => s.sport).join(','),
  );
  const now = new Date();
  const today = dayKey(now);
  const tabs = load.data ? matchTabs(load.data, now) : null;
  return (
    <AccountPage title={M.title} load={load}>
      {tabs ? (
        <>
          <TabChips<MatchesTab>
            tabs={(['upcoming', 'live', 'completed'] as const).map((k) => ({ key: k, label: M.tabs[k], count: k === 'live' ? undefined : tabs[k].length }))}
            value={tab}
            onChange={setTab}
          />
          {tab === 'upcoming' ? (
            tabs.upcoming.length === 0 ? (
              <EmptyBlock icon="calendar-outline" title={M.noUpcoming} sub={M.noUpcomingSub} action={M.newChallenge} onAction={() => router.push('/(tabs)/challenges')} />
            ) : (
              <>
                <NextMatch m={tabs.upcoming[0]!} today={today} />
                {tabs.upcoming.length > 1 ? <SectionHead title={M.later} /> : null}
                {tabs.upcoming.slice(1).map((m) => (
                  <LaterCard key={m.id} m={m} />
                ))}
              </>
            )
          ) : tab === 'live' ? (
            tabs.live.length === 0 ? (
              <EmptyBlock icon="radio-outline" title={M.noLive} sub={M.noLiveSub} />
            ) : (
              tabs.live.map((m) => <NextMatch key={m.id} m={m} today={today} live />)
            )
          ) : tabs.completed.length === 0 && tabs.waiting.length === 0 ? (
            <EmptyBlock icon="trophy-outline" title={M.noCompleted} sub={M.noCompletedSub} action={M.newChallenge} onAction={() => router.push('/(tabs)/challenges')} />
          ) : (
            <>
              {tabs.waiting.map((m) => (
                <ResultCard key={m.id} m={m} today={today} waiting />
              ))}
              {tabs.completed.map((m, i) => (
                <ResultCard key={m.id} m={m} today={today} full={i === 0} />
              ))}
            </>
          )}
        </>
      ) : null}
    </AccountPage>
  );
}

function Side({ name, us }: { name: string; us?: boolean }) {
  return (
    <View style={st.side}>
      <View style={[st.circle, { backgroundColor: us ? ac.lime : ac.white }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <AT size={18} w={800}>
          {initials(name) || '?'}
        </AT>
      </View>
      <AT size={13} w={700} color={ac.white} numberOfLines={2} style={st.center}>
        {name}
      </AT>
    </View>
  );
}

/** Navy "Next match" card: both sides, VS, Match details (lime) and Directions (outlined). */
function NextMatch({ m, today, live }: { m: ScheduledMatch; today: string; live?: boolean }) {
  const { dict } = useT();
  const A = dict.account;
  const M = A.matches;
  const n = daysUntil(m.date, today);
  const when = live ? M.liveNow : n <= 0 ? M.today : n === 1 ? M.tomorrow : fill(M.inDays, { n });
  const them = m.them ?? M.opponentTbd;
  const open = matchPage(m);
  return (
    <View style={st.next}>
      <View style={st.nextTop}>
        <AT size={13} w={700} color={ac.onNavyMuted}>
          {live ? M.liveNow : M.next}
        </AT>
        <View style={st.whenPill}>
          <AT size={12} w={800}>
            {when}
          </AT>
        </View>
      </View>
      <View style={st.sides} accessible accessibilityLabel={`${m.us ?? ''} ${M.vs} ${them}`}>
        <Side name={m.us ?? '—'} us />
        <AT size={22} w={800} condensed color={ac.lime} style={st.vs}>
          {M.vs}
        </AT>
        <Side name={them} />
      </View>
      <AT size={15} w={700} color={ac.white} style={st.center}>
        {whenText(A, m)}
      </AT>
      <AT size={13} color={ac.onNavyMuted} style={st.center}>
        {[sportLabel(m.sport), m.venue ?? m.detail].filter(Boolean).join(' · ')}
      </AT>
      <View style={st.nextBtns}>
        {open ? <Btn label={M.details} onPress={open} kind="lime" style={st.flex} /> : null}
        {m.venue ? <Btn label={M.directions} icon="navigate-outline" onPress={() => openDirections(m.venue!)} kind="outline" outlineColor={ac.white} style={st.flex} /> : null}
      </View>
    </View>
  );
}

function LaterCard({ m }: { m: ScheduledMatch }) {
  const { dict } = useT();
  const A = dict.account;
  const open = matchPage(m);
  return (
    <Pressable onPress={open ?? undefined} disabled={!open} accessibilityRole={open ? 'button' : undefined} accessibilityLabel={`${m.title}. ${whenText(A, m)}. ${m.detail}`}>
      <Card pad style={st.row}>
        <View style={st.dateBox}>
          <AT size={12} w={700} color={ac.text2}>
            {A.monthsShort[Number(m.date.slice(5, 7)) - 1]}
          </AT>
          <AT size={20} w={800} condensed>
            {Number(m.date.slice(8, 10))}
          </AT>
        </View>
        <View style={st.flex}>
          <AT size={15} w={700} lh={1.25}>
            {m.title}
          </AT>
          <AT size={13} color={ac.text2} lh={1.3}>
            {[whenText(A, m), m.detail].join(' · ')}
          </AT>
        </View>
        {open ? <Ionicons name="chevron-forward" size={18} color={ac.icon} /> : null}
      </Card>
    </Pressable>
  );
}

function ResultCard({ m, today, full, waiting }: { m: PlayerMatch; today: string; full?: boolean; waiting?: boolean }) {
  const { dict } = useT();
  const A = dict.account;
  const M = A.matches;
  const open = matchPage(m);
  const outcome = m.outcome === 'won' ? M.won : m.outcome === 'drawn' ? M.drew : M.lost;
  const meta = [shortDate(A, m.date, today), sportLabel(m.sport), m.tournamentName ?? A.report.challenge].join(' · ');
  return (
    <Card pad>
      <View style={st.row}>
        <View style={st.flex}>
          <AT size={16} w={800} lh={1.25}>
            {`${m.us ? `${m.us} ${M.vs.toLowerCase()} ` : ''}${m.opponent}`}
          </AT>
          <AT size={13} color={ac.text2} lh={1.3}>
            {meta}
          </AT>
        </View>
        {waiting ? <Pill kind="pending" label={A.tournaments.pending} /> : <Pill kind={m.outcome === 'lost' ? 'muted' : 'approved'} label={outcome} />}
      </View>
      {waiting ? (
        <AT size={13} w={600} lh={1.3} style={st.mt8}>
          {M.waiting}
        </AT>
      ) : null}
      {m.score ? (
        <AT size={20} w={800} condensed style={st.mt8}>
          {fill(M.result, { outcome, score: m.score })}
        </AT>
      ) : null}
      {full && m.playerOfMatch ? (
        <View style={st.potm}>
          <Ionicons name="star" size={16} color={ac.navy} />
          <AT size={13} w={800}>
            {M.potm}
          </AT>
        </View>
      ) : null}
      {full && m.stats?.length ? (
        <View style={st.stats}>
          <AT size={14} w={800} accessibilityRole="header">
            {M.stats}
          </AT>
          {m.stats.map((s) => {
            const total = Math.max(1, s.us + s.them);
            return (
              <View key={s.label} style={st.stat} accessible accessibilityLabel={`${s.label}: ${s.us}, ${m.opponent} ${s.them}`}>
                <View style={st.statTop}>
                  <AT size={14} w={800}>
                    {s.us}
                  </AT>
                  <AT size={13} color={ac.text2}>
                    {s.label}
                  </AT>
                  <AT size={14} w={800}>
                    {s.them}
                  </AT>
                </View>
                <View style={st.bar}>
                  <View style={[st.barUs, { flex: s.us / total }]} />
                  <View style={[st.barThem, { flex: s.them / total }]} />
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
      {!waiting && (open || m.reportUrl) ? (
        <View style={st.linksWrap}>
          <Divider />
          <View style={st.links}>
            {open ? (
              <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`${M.details}, ${m.opponent}`} style={st.link}>
                <AT size={15} w={700}>{`${M.details} ›`}</AT>
              </Pressable>
            ) : null}
            {m.reportUrl ? (
              <Pressable onPress={() => Linking.openURL(m.reportUrl!).catch(() => {})} accessibilityRole="link" style={st.link}>
                <AT size={15} w={700}>{`${M.report} ›`}</AT>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  mt8: { marginTop: 8 },
  next: { backgroundColor: ac.navy, borderRadius: 22, padding: 18, gap: 8 },
  nextTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  whenPill: { backgroundColor: ac.lime, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  sides: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 10, marginVertical: 6 },
  side: { flex: 1, alignItems: 'center', gap: 6 },
  circle: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  vs: { fontStyle: 'italic', marginTop: 14 },
  nextBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateBox: { width: 48, height: 52, borderRadius: 14, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center' },
  potm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: ac.lime,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 10,
  },
  stats: { gap: 10, marginTop: 14, marginBottom: 6 },
  stat: { gap: 4 },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bar: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', gap: 2 },
  barUs: { backgroundColor: ac.navy, borderRadius: 3 },
  barThem: { backgroundColor: ac.court, borderRadius: 3 },
  linksWrap: { marginTop: 10, marginBottom: -8 },
  links: { flexDirection: 'row', gap: 20 },
  link: { minHeight: 44, justifyContent: 'center' },
});
