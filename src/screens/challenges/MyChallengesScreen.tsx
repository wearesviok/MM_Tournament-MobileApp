import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { pageBucket } from '@/services/challengeLifecycle';
import { listChallenges, myActive, myHistory, opponentStates, type Challenge, type OpponentState } from '@/services/challenges';
import { interestSport, TEAM_CHALLENGE_SPORT_IDS } from '@/config/challengeSports';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { jt } from '@/theme';
import { opponentOf, rematchState } from './logic';
import { ChallengeCard, Notice, RecentCard, RowSkeleton } from './parts';
import { TeamChallengeList, useTeamChallengeList } from './TeamChallengeList';

type Sub = 'team' | 'active' | 'history';

/** My Challenges (from Profile / Passport): Team (every team challenge, Withdraw / Undo), Active (upcoming + pending) and History (with Rematch). */
export function MyChallengesScreen() {
  const insets = useSafeAreaInsets();
  const dockSpace = useTabBarSpace();
  const params = useLocalSearchParams<{ sub?: string }>();
  const { isGuest, user } = useSession();
  const { requireAuth } = useLoginGate();
  const toast = useToast();
  const { version } = useJoin();
  const [sub, setSub] = useState<Sub>(params.sub === 'history' || params.sub === 'active' ? params.sub : 'team');
  const team = useTeamChallengeList(interestSport(user?.skills?.map((k) => k.sport) ?? []) ?? TEAM_CHALLENGE_SPORT_IDS[0]!);
  const [data, setData] = useState<{ active: Challenge[]; history: Challenge[]; all: Challenge[]; opp: Record<string, OpponentState> } | null | 'error'>(null);
  const [n, setN] = useState(0);

  useEffect(() => {
    if (isGuest) return;
    let alive = true;
    Promise.all([myActive(), myHistory(), listChallenges(), opponentStates()])
      .then(([active, history, all, opp]) => alive && setData({ active, history, all, opp }))
      .catch(() => alive && setData('error'));
    return () => {
      alive = false;
    };
  }, [isGuest, version, n]);

  const onOpen = useCallback((c: Challenge) => toast.show(`${c.title}: challenge details are coming soon`), [toast]);
  const onRematch = useCallback((c: Challenge) => router.push({ pathname: '/challenge/new', params: { rematchOf: c.id } }), []);
  const ready = data && data !== 'error' ? data : null;
  const rows = ready && sub !== 'team' ? (sub === 'active' ? ready.active : ready.history) : [];

  const header = (
    <View>
      <View style={[styles.blue, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/challenges'))} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={jt.white} />
        </Pressable>
        <T size={32} w={900} color={jt.white} lh={34} style={styles.title} accessibilityRole="header">
          My Challenges
        </T>
      </View>
      <View style={styles.sheet}>
        <View style={styles.subRow} accessibilityRole="tablist">
          {(
            [
              ['team', 'Team', team.data?.total],
              ['active', 'Active', ready?.active.length],
              ['history', 'History', ready?.history.length],
            ] as const
          ).map(([id, label, count]) => {
            const on = sub === id;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  select();
                  setSub(id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.subBtn, on && styles.subOn]}
              >
                <T size={13.5} w={800} color={on ? jt.white : jt.mute}>
                  {label}
                  {count !== undefined ? ` ${count}` : ''}
                </T>
              </Pressable>
            );
          })}
        </View>
        {isGuest ? (
          <Notice text="Sign in to see your challenges." action="Sign in" onAction={() => requireAuth('sendChallenge')} />
        ) : sub === 'team' ? (
          team.data === null ? (
            <RowSkeleton h={76} />
          ) : team.data.rows.length === 0 ? (
            <Notice
              text={team.team ? 'No team challenges yet.' : 'Join or create a team to play team challenges.'}
              action="Challenge a team"
              onAction={() => router.push('/challenge/team')}
            />
          ) : (
            <View style={styles.teamWrap}>
              {/* Live ones only; closed challenges (withdrawn … forfeit) are in Profile → Challenge history. */}
              <TeamChallengeList
                rows={team.data.rows.filter((r) => r.category === 'team' && pageBucket(r.status) !== null)}
                today={team.data.today}
                team={team.team}
                justNow={team.justNow}
                onRemove={team.askRemove}
                onAction={team.onAction}
              />
            </View>
          )
        ) : data === null ? (
          <RowSkeleton h={110} />
        ) : data === 'error' ? (
          <Notice tone="error" text="Couldn't load your challenges." action="Try again" onAction={() => setN((x) => x + 1)} />
        ) : rows.length === 0 ? (
          <Notice text={sub === 'active' ? 'No active challenges.' : 'No completed challenges yet.'} action="Find a challenge" onAction={() => router.push('/challenges')} />
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) =>
          sub === 'active' ? (
            <ChallengeCard c={item} onPress={onOpen} style={styles.rowWrap} />
          ) : (
            <View style={styles.histWrap}>
              <RecentCard full c={item} opponent={opponentOf(item)} rematch={ready ? rematchState(item, ready.all, ready.opp) : 'hidden'} onRematch={onRematch} onOpen={onOpen} />
            </View>
          )
        }
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: dockSpace }}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />
      {team.dialog}
      <AppDock />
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
  subRow: { flexDirection: 'row', gap: 8, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 14 },
  subBtn: { height: 40, borderRadius: 20, backgroundColor: jt.white, borderWidth: 1.5, borderColor: jt.line, paddingHorizontal: 16, justifyContent: 'center' },
  subOn: { backgroundColor: jt.ink, borderColor: jt.ink },
  rowWrap: { marginHorizontal: 20, marginBottom: 12 },
  teamWrap: { marginHorizontal: 20, marginBottom: 12 },
  histWrap: { marginHorizontal: 20, marginBottom: 12, alignItems: 'stretch' },
});
