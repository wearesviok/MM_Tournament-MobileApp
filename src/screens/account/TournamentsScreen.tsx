import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { fill, shortDate } from '@/account/format';
import { tournamentCounts, tournamentTabs, type TournamentEntry } from '@/account/lists';
import { dayKey } from '@/account/report';
import { useT } from '@/i18n';
import { loadTournamentEntries } from '@/services/account';
import type { MockUser } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Card, Divider, EmptyBlock, Pill, SectionHead, TabChips, usePageLoad, type PillKind } from './kit';
import { sportLabel } from './SportsScreen';

type Tab = 'upcoming' | 'registrations' | 'completed' | 'withdrawn';
/** Old `?filter=` values: "playing" (after registering) opens Registrations. */
const FROM_FILTER: Record<string, Tab> = { playing: 'registrations', upcoming: 'upcoming', completed: 'completed', withdrawn: 'withdrawn' };

/** My Account › My Tournaments: the player's own entries (organiser tournaments live in Tournament Management). */
export function TournamentsScreen({ user }: { user: MockUser }) {
  const { filter } = useLocalSearchParams<{ filter?: string }>();
  const { dict } = useT();
  const T = dict.account.tournaments;
  const [tab, setTab] = useState<Tab>(FROM_FILTER[filter ?? ''] ?? 'upcoming');
  const load = usePageLoad(`tournaments:${user.id}`, loadTournamentEntries);
  if (filter === 'organising') return <Redirect href="/organise" />;
  const today = dayKey(new Date());
  const entries = load.data ?? [];
  const tabs = tournamentTabs(entries, today);
  const c = tournamentCounts(entries, today);
  const list = tabs[tab];
  return (
    <AccountPage title={T.title} load={load}>
      {load.data ? (
        <>
          <View
            style={st.summary}
            accessible
            accessibilityLabel={`${T.approved} ${c.approved}, ${T.pending} ${c.pending}, ${T.completed} ${c.completed}, ${T.certificates} ${c.certificates}`}
          >
            {(
              [
                [c.approved, T.approved],
                [c.pending, T.pending],
                [c.completed, T.completed],
                [c.certificates, T.certificates],
              ] as const
            ).map(([n, label], i) => (
              <View key={label} style={[st.sumCell, i > 0 && st.sumDivider]}>
                <AT size={26} w={800} condensed color={ac.lime} style={st.num}>
                  {n}
                </AT>
                <AT size={12} color={ac.onNavyMuted} numberOfLines={1}>
                  {label}
                </AT>
              </View>
            ))}
          </View>
          <TabChips<Tab>
            tabs={(['upcoming', 'registrations', 'completed', 'withdrawn'] as const).map((k) => ({ key: k, label: T.tabs[k], count: tabs[k].length }))}
            value={tab}
            onChange={setTab}
          />
          {list.length === 0 ? (
            <EmptyBlock icon="trophy-outline" title={T.empty[tab]} sub={T.emptySub} action={T.find} onAction={() => router.push('/(tabs)/tournaments')} />
          ) : (
            list.map((e) => <EntryCard key={e.id} e={e} today={today} />)
          )}
          {tab === 'completed' ? <Certificates entries={tabs.certificates} /> : null}
        </>
      ) : null}
    </AccountPage>
  );
}

const STATUS: Record<TournamentEntry['status'], PillKind> = {
  approved: 'approved',
  pending: 'pending',
  not_approved: 'bad',
  cancelled: 'muted',
  withdrawn: 'muted',
  completed: 'muted',
};

function EntryCard({ e, today }: { e: TournamentEntry; today: string }) {
  const { dict } = useT();
  const A = dict.account;
  const T = A.tournaments;
  const statusText = { approved: T.approved, pending: T.pending, not_approved: T.notApproved, cancelled: T.cancelled, withdrawn: T.withdrawn, completed: T.completed }[e.status];
  const dates = e.startDate === e.endDate ? shortDate(A, e.startDate, today) : `${shortDate(A, e.startDate, today)} – ${shortDate(A, e.endDate, today)}`;
  const meta = [dates, sportLabel(e.sport), e.team].filter(Boolean).join(' · ');
  const open = () => router.push({ pathname: '/tournament/[id]', params: { id: e.tournamentId } });
  const isDev = e.id.startsWith('dev-');
  const action =
    e.status === 'not_approved'
      ? { label: T.findAnother, go: () => router.push('/(tabs)/tournaments') }
      : e.status === 'completed'
        ? { label: T.results, go: open }
        : isDev
          ? null
          : { label: T.view, go: open };
  return (
    <Card pad>
      <View style={st.entryTop}>
        <AT size={16} w={800} lh={1.25} style={st.flex}>
          {e.name}
        </AT>
        <Pill kind={STATUS[e.status]} label={e.status === 'completed' && e.result ? e.result : statusText} />
      </View>
      <AT size={13} color={ac.text2} lh={1.3} style={st.mt4}>
        {meta}
      </AT>
      {e.reason ? (
        <AT size={14} w={600} color={e.status === 'not_approved' ? ac.red : ac.navy} lh={1.3} style={st.mt6}>
          {e.reason}
        </AT>
      ) : null}
      {e.refund ? (
        <AT size={13} color={ac.text2} style={st.mt4}>
          {fill(T.refund, { amount: e.refund })}
        </AT>
      ) : null}
      {action ? (
        <View style={st.actionWrap}>
          <Divider />
          <Pressable onPress={action.go} accessibilityRole="button" accessibilityLabel={`${action.label.replace('›', '').trim()}, ${e.name}`} style={st.action}>
            <AT size={15} w={700}>
              {action.label}
            </AT>
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}

function Certificates({ entries }: { entries: TournamentEntry[] }) {
  const { dict } = useT();
  const T = dict.account.tournaments;
  const toast = useToast();
  return (
    <>
      <SectionHead title={T.certificates} />
      <Card>
        {entries.length === 0 ? (
          <AT size={14} color={ac.text2} style={st.pad}>
            {T.noCertificates}
          </AT>
        ) : (
          entries.map((e, i) => {
            const kind = T.kinds[e.certificate!.kind];
            return (
              <View key={e.id}>
                <Pressable
                  onPress={() => Linking.openURL(e.certificate!.url).catch(() => toast.show(dict.account.pageError))}
                  accessibilityRole="link"
                  accessibilityLabel={fill(T.download, { name: `${e.name}, ${kind}` })}
                  style={st.cert}
                >
                  <View style={st.certIcon}>
                    <Ionicons name="document-text-outline" size={20} color={ac.lime} />
                  </View>
                  <View style={st.flex}>
                    <AT size={15} w={700} numberOfLines={2}>
                      {e.name}
                    </AT>
                    <AT size={13} color={ac.text2}>
                      {fill(T.pdf, { kind })}
                    </AT>
                  </View>
                  <Ionicons name="download-outline" size={20} color={ac.navy} />
                </Pressable>
                {i < entries.length - 1 ? <Divider /> : null}
              </View>
            );
          })
        )}
      </Card>
    </>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  pad: { paddingVertical: 16 },
  summary: { flexDirection: 'row', backgroundColor: ac.navy, borderRadius: 22, paddingVertical: 18, paddingHorizontal: 8 },
  sumCell: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  sumDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.16)' },
  num: { fontStyle: 'italic' },
  entryTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  actionWrap: { marginTop: 10, marginBottom: -8 },
  action: { minHeight: 44, justifyContent: 'center' },
  cert: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  certIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
});
