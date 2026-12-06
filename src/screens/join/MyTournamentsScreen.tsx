import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Notice } from '@/components/ui/Notice';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { acceptPartnerInvite, myCompleted, type CompletedEntry, type UpcomingEntry } from '@/services/tournaments';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { jt } from '@/theme';
import { EmptyMy, ResultCard, StatsBar, SubTabs, UpcomingCard } from './my';
import { ListSkeleton, select } from './parts';
import { useResumePayment } from './useResumePayment';

type Row = { k: 'u'; e: UpcomingEntry } | { k: 'c'; c: CompletedEntry };
type Done = { items: CompletedEntry[]; hasMore: boolean; page: number; stats: { played: number; titles: number; podiums: number; won: number } };

/**
 * My Tournaments (opened from Profile / Passport, ticket and success screens):
 * Upcoming registrations and Completed results. Signed-in players only.
 * Route: /my-tournaments?sub=upcoming|completed
 */
export function MyTournamentsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ sub?: string }>();
  const { user, isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const toast = useToast();
  const j = useJoin();
  const { t: tr } = useT();
  const { sub, setSub, upcoming, upcomingError, reloadUpcoming } = j;
  const payment = useResumePayment();
  const [done, setDone] = useState<Done | null>(null);
  const [doneError, setDoneError] = useState(false);
  const [doneTry, setDoneTry] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [invite, setInvite] = useState<UpcomingEntry | null>(null);
  const [accepting, setAccepting] = useState<string | null>(null);

  useEffect(() => {
    if (params.sub === 'upcoming' || params.sub === 'completed') setSub(params.sub);
  }, [params.sub, setSub]);

  // Signed out: never show the previous account's results to the next one.
  const [wasGuest, setWasGuest] = useState(isGuest);
  if (wasGuest !== isGuest) {
    setWasGuest(isGuest);
    if (isGuest) {
      setDone(null);
      setDoneError(false);
    }
  }
  useEffect(() => {
    if (isGuest) return;
    let alive = true;
    myCompleted(0)
      .then((r) => {
        if (!alive) return;
        setDone({ ...r, page: 0 });
        setDoneError(false);
      })
      .catch(() => {
        if (alive) setDoneError(true);
      });
    return () => {
      alive = false;
    };
  }, [isGuest, j.version, doneTry]);
  const loadOlder = async () => {
    if (!done?.hasMore || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const r = await myCompleted(done.page + 1);
      setDone({ ...r, items: [...done.items, ...r.items], page: done.page + 1 });
    } catch {
      toast.show(tr('join.olderError'));
    } finally {
      setLoadingOlder(false);
    }
  };

  const userName = user?.name ?? 'You';
  const openUpcoming = useCallback((e: UpcomingEntry) => router.push({ pathname: '/tournament/[id]', params: { id: e.tournamentId } }), []);
  const ticket = useCallback((e: UpcomingEntry) => router.push({ pathname: '/registered/[id]', params: { id: e.registrationId, ticket: '1' } }), []);
  const result = useCallback(() => toast.show('Full results and scorecards are coming soon'), [toast]); // TODO(results): tournament result screen
  const { bump } = j;
  const accept = useCallback(
    async (e: UpcomingEntry) => {
      setAccepting(e.registrationId);
      try {
        await acceptPartnerInvite(e.registrationId);
        toast.show(`You're in for ${e.tournament.name}`);
        bump(); // refetch the upcoming list
      } catch {
        toast.show("Couldn't accept the invite. Please try again.");
      } finally {
        setAccepting(null);
      }
    },
    [bump, toast],
  );
  const { resume } = payment;
  const pay = useCallback(
    async (e: UpcomingEntry) => {
      const reg = await resume(e);
      if (reg) router.push({ pathname: '/registered/[id]', params: { id: reg.registrationId } });
    },
    [resume],
  );
  const findOne = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/tournaments'));

  const rows: Row[] = isGuest ? [] : sub === 'upcoming' ? (upcoming ?? []).map((e) => ({ k: 'u' as const, e })) : (done?.items ?? []).map((c) => ({ k: 'c' as const, c }));

  const header = (
    <View>
      <View style={[styles.blue, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={findOne} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={jt.white} />
        </Pressable>
        <T size={32} w={900} color={jt.white} lh={34} style={styles.title} accessibilityRole="header">
          My Tournaments
        </T>
      </View>
      <View style={styles.sheet}>
        <SubTabs
          sub={sub}
          upcoming={upcoming?.length ?? 0}
          completed={done?.stats.played ?? 0}
          onChange={(x) => {
            select();
            setSub(x);
          }}
        />
        {isGuest ? (
          <EmptyMy text="Sign in to see your tournaments, tickets and results." cta="Sign in" onCta={() => requireAuth('account')} />
        ) : sub === 'upcoming' ? (
          upcoming === null ? (
            upcomingError ? (
              <Notice tone="error" text={tr('join.myError')} action={tr('common.retry')} onAction={reloadUpcoming} style={styles.notice} />
            ) : (
              <ListSkeleton />
            )
          ) : upcoming.length === 0 ? (
            <EmptyMy text="No upcoming tournaments yet." cta="Find a tournament" onCta={findOne} />
          ) : null
        ) : done === null ? (
          doneError ? (
            <Notice
              tone="error"
              text={tr('join.myError')}
              action={tr('common.retry')}
              onAction={() => {
                setDoneError(false);
                setDoneTry((n) => n + 1);
              }}
              style={styles.notice}
            />
          ) : (
            <ListSkeleton />
          )
        ) : done.items.length === 0 ? (
          <EmptyMy text="Your results will show here after your first tournament." />
        ) : (
          <StatsBar stats={done.stats} />
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <FlatList
        data={rows}
        keyExtractor={(r) => (r.k === 'u' ? r.e.registrationId : r.c.registrationId)}
        renderItem={({ item: r }) =>
          r.k === 'u' ? (
            <UpcomingCard
              e={r.e}
              userName={userName}
              onOpen={openUpcoming}
              onTicket={ticket}
              onInvite={setInvite}
              onAccept={accept}
              accepting={accepting === r.e.registrationId}
              onPay={pay}
              paying={payment.busyId === r.e.registrationId}
            />
          ) : (
            <ResultCard c={r.c} userName={userName} onPress={result} />
          )
        }
        ListHeaderComponent={header}
        onEndReached={sub === 'completed' ? loadOlder : undefined}
        onEndReachedThreshold={0.4}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />

      {payment.sheet}
      <BottomSheet visible={!!invite} onClose={() => setInvite(null)} title="Invite players">
        {invite && (
          <View style={styles.inviteBody}>
            <T size={14} color={jt.ink} lh={20}>
              {invite.teamName} has {invite.playersCount} of {invite.squadMin} players. Share the invite link so your squad can join before {invite.tournament.name}.
            </T>
            <View style={styles.inviteRow}>
              <Pressable
                onPress={() => {
                  const msg = encodeURIComponent(`Join ${invite.teamName} for ${invite.tournament.name} on Mera Maidaan: https://meramaidaan.app/r/${invite.registrationId}`);
                  Linking.openURL(`whatsapp://send?text=${msg}`).catch(() => Linking.openURL(`https://wa.me/?text=${msg}`));
                }}
                accessibilityRole="button"
                style={styles.inviteBtn}
              >
                <MaterialCommunityIcons name="whatsapp" size={18} color={jt.blue} />
                <T size={14} w={800} color={jt.blue}>
                  WhatsApp
                </T>
              </Pressable>
              <Pressable
                onPress={async () => {
                  await Clipboard.setStringAsync(`https://meramaidaan.app/r/${invite.registrationId}`);
                  toast.show('Invite link copied');
                }}
                accessibilityRole="button"
                style={styles.inviteBtn}
              >
                <MaterialCommunityIcons name="link-variant" size={18} color={jt.blue} />
                <T size={14} w={800} color={jt.blue}>
                  Copy link
                </T>
              </Pressable>
            </View>
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.blue },
  list: { flex: 1, backgroundColor: jt.cool },
  blue: { backgroundColor: jt.blue, paddingHorizontal: 16, paddingBottom: 26 + 28 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: jt.white14, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 16 },
  sheet: { backgroundColor: jt.cool, borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -28, paddingBottom: 4 },
  notice: { marginTop: 16 },
  inviteBody: { gap: 16, paddingBottom: 8 },
  inviteRow: { flexDirection: 'row', gap: 10 },
  inviteBtn: { flex: 1, height: 48, borderRadius: 24, backgroundColor: jt.cool, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
