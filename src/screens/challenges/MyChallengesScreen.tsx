import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isApiError } from '@/api/errors';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { OfflineError } from '@/data/DataService';
import { ChoiceChips, select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import {
  acceptChallenge,
  declineChallenge,
  listChallenges,
  myActive,
  myHistory,
  opponentStates,
  reportResult,
  type Challenge,
  type OpponentState,
  type ResultReport,
} from '@/services/challenges';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { jt } from '@/theme';
import { challengeActions, opponentOf, rematchState } from './logic';
import { ChallengeCard, Notice, RecentCard, RowSkeleton } from './parts';

type Sub = 'active' | 'history';

/** My Challenges (from Profile / Passport): Active (upcoming + pending) and History (with Rematch). */
export function MyChallengesScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ sub?: string }>();
  const { isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const toast = useToast();
  const { version, bump } = useJoin();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reporting, setReporting] = useState<Challenge | null>(null);

  /** One service call for a row: buttons disabled meanwhile, API errors shown as a toast. */
  const act = useCallback(
    async (c: Challenge, call: () => Promise<unknown>, done: string) => {
      setBusyId(c.id);
      try {
        // null = it worked, but the challenge moved to a state this list doesn't show: just refetch.
        const out = await call();
        toast.show(out === null ? 'Challenge updated' : done);
        bump();
        return true;
      } catch (e) {
        toast.show(
          e instanceof OfflineError ? 'No internet — try again' : isApiError(e) ? e.message : 'Something went wrong. Please try again.',
        );
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [bump, toast],
  );
  const [sub, setSub] = useState<Sub>(params.sub === 'history' ? 'history' : 'active');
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
  const rows = ready ? (sub === 'active' ? ready.active : ready.history) : [];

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
            <View style={styles.rowWrap}>
              <ChallengeCard c={item} onPress={onOpen} />
              <ActionRow
                c={item}
                busy={busyId === item.id}
                onAccept={() => act(item, () => acceptChallenge(item.id), 'Challenge accepted')}
                onDecline={() => act(item, () => declineChallenge(item.id), 'Challenge declined')}
                onReport={() => setReporting(item)}
              />
            </View>
          ) : (
            <View style={styles.histWrap}>
              <RecentCard full c={item} opponent={opponentOf(item)} rematch={ready ? rematchState(item, ready.all, ready.opp) : 'hidden'} onRematch={onRematch} onOpen={onOpen} />
            </View>
          )
        }
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />
      <ReportSheet
        c={reporting}
        busy={!!reporting && busyId === reporting.id}
        onClose={() => setReporting(null)}
        onSubmit={async (r) => {
          if (!reporting) return;
          const c = reporting;
          if (await act(c, () => reportResult(c.id, r), 'Result sent')) setReporting(null);
        }}
      />
    </View>
  );
}

function SmallBtn({ label, onPress, disabled, tone = 'primary' }: { label: string; onPress: () => void; disabled?: boolean; tone?: 'primary' | 'ghost' }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.btn, tone === 'primary' ? styles.btnPrimary : styles.btnGhost, disabled && styles.dim]}
    >
      <T size={13.5} w={900} color={tone === 'primary' ? jt.lime : jt.ink}>
        {label}
      </T>
    </Pressable>
  );
}

/** The action row under an Active challenge, chosen by `challengeActions`. */
function ActionRow({ c, busy, onAccept, onDecline, onReport }: { c: Challenge; busy: boolean; onAccept: () => void; onDecline: () => void; onReport: () => void }) {
  const a = challengeActions(c);
  if (!a) return null;
  if (a === 'respond')
    return (
      <View style={styles.actions}>
        <SmallBtn label="Accept" onPress={onAccept} disabled={busy} />
        <SmallBtn label="Decline" tone="ghost" onPress={onDecline} disabled={busy} />
      </View>
    );
  if (a === 'awaiting')
    return (
      <T size={13} color={jt.mute} style={styles.note}>
        Waiting for the other side to confirm the result
      </T>
    );
  if (a === 'disputed')
    // Ruling C39: the app cannot resolve a dispute, so either side may report again.
    return (
      <View style={styles.disputed}>
        <T size={13} w={700} color={jt.danger} lh={18}>
          Result disputed: the two sides reported different results
        </T>
        <View style={styles.actions}>
          <SmallBtn label="Report result" onPress={onReport} disabled={busy} />
        </View>
      </View>
    );
  return (
    <View style={styles.actions}>
      <SmallBtn label="Report result" onPress={onReport} disabled={busy} />
    </View>
  );
}

const OUTCOMES: { label: string; v: ResultReport['outcome'] }[] = [
  { label: 'Win', v: 'win' },
  { label: 'Loss', v: 'loss' },
  { label: 'Draw', v: 'draw' },
];

function ReportSheet({ c, busy, onClose, onSubmit }: { c: Challenge | null; busy: boolean; onClose: () => void; onSubmit: (r: ResultReport) => void }) {
  return (
    <BottomSheet visible={!!c} onClose={onClose} title="Report result">
      {/* keyed so each challenge starts with a fresh form */}
      {c && <ReportForm key={c.id} c={c} busy={busy} onSubmit={onSubmit} />}
    </BottomSheet>
  );
}

function ReportForm({ c, busy, onSubmit }: { c: Challenge; busy: boolean; onSubmit: (r: ResultReport) => void }) {
  const [outcome, setOutcome] = useState<ResultReport['outcome']>('win');
  const [score, setScore] = useState('');
  return (
    <View style={styles.sheetBody}>
      <T size={14} color={jt.ink} lh={20}>
        {c.title}
      </T>
      <ChoiceChips options={OUTCOMES} value={outcome} onPick={setOutcome} />
      <TextInput
        value={score}
        onChangeText={setScore}
        maxLength={40}
        placeholder="Score (optional), e.g. 112/4 vs 98/9"
        placeholderTextColor={jt.mute}
        accessibilityLabel="Score (optional)"
        style={styles.input}
      />
      <SmallBtn label={busy ? 'Sending…' : 'Submit'} onPress={() => onSubmit({ outcome, score: score.trim() || undefined })} disabled={busy} />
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
  rowWrap: { marginHorizontal: 20, marginBottom: 12, gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: jt.deep },
  btnGhost: { backgroundColor: jt.white, borderWidth: 1.5, borderColor: jt.line },
  dim: { opacity: 0.5 },
  note: { paddingHorizontal: 4 },
  disputed: { gap: 8 },
  sheetBody: { gap: 12, paddingBottom: 8 },
  input: { outlineWidth: 0, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: jt.line, paddingHorizontal: 14, color: jt.ink, fontSize: 15 },
  histWrap: { marginHorizontal: 20, marginBottom: 12, alignItems: 'stretch' },
});
