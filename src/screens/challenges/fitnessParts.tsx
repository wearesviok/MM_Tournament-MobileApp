import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ACTIVITIES, endOf, num, type Activity, type Bar as Day, type FitnessChallenge } from '@/fitness/model';
import { T } from '@/screens/onboarding/kit';
import { healthName, setManual, syncHealth, type FitnessState } from '@/services/fitnessChallenges';
import { deny, type Denied } from '@/services/challengeRules';
import { useToast } from '@/state/toast';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { shortDate } from './TeamChallengeList';
import { BAR, Btn, Field, IconDot, Input, Muted, Navy, Pill, Row, Rows, Sheet } from './ui';

export const FORMAT = { solo: 'Solo', couple: 'Couple', group: 'Group' } as const;
export const rangeOf = (c: Pick<FitnessChallenge, 'start' | 'days'>) => (c.days === 1 ? shortDate(c.start, true) : `${shortDate(c.start, true)} to ${shortDate(endOf(c), true)}`);
/** "Today, 4:12 PM" */
export const syncedAt = (ts: number) => {
  const d = new Date(ts);
  const today = d.toDateString() === new Date().toDateString();
  return `${today ? 'today' : shortDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)}, ${((d.getHours() + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
};
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : num(n));

/** Seven days of bars on navy: lime when the goal was met, with the goal as a dashed line. Every bar has its number. */
export function DayChart({ bars, goal, activity, today, title }: { bars: Day[]; goal: number; activity: Activity; today: string; title: string }) {
  const top = Math.max(goal, ...bars.map((b) => b.value)) * 1.12;
  const unit = ACTIVITIES[activity].unit;
  return (
    <Navy>
      <View accessible role="img" accessibilityLabel={`${title}. ${bars.filter((b) => !b.future).map((b) => `${shortDate(b.day, true)}: ${num(b.value)} ${unit}${b.met ? ', goal met' : ''}`).join('. ')}. Goal ${num(goal)} ${unit}.`}>
        <View style={st.chart}>
          <View style={[st.goal, { bottom: (goal / top) * CHART }]} />
          {bars.map((b) => (
            <View key={b.day} style={st.col}>
              {b.value > 0 && (
                <View style={st.val}>
                  <T size={11} w={700} color={ch.white} numberOfLines={1} maxFontSizeMultiplier={1}>
                    {short(b.value)}
                  </T>
                </View>
              )}
              <View style={[st.bar, { height: Math.max(4, (b.value / top) * CHART), backgroundColor: b.met ? ch.neon : b.value ? BELOW : 'rgba(255,255,255,0.16)' }]} />
            </View>
          ))}
        </View>
        <View style={st.days}>
          {bars.map((b) => (
            <T key={b.day} size={12} w={b.day === today ? 800 : 600} color={b.day === today ? ch.white : ch.mutedOnNavy} align="center" style={st.day} maxFontSizeMultiplier={1.1}>
              {shortDate(b.day, true).slice(0, 3)}
            </T>
          ))}
        </View>
      </View>
      <View style={st.legend}>
        <View style={[st.key, { backgroundColor: ch.neon }]} />
        <T size={12} w={600} color={ch.mutedOnNavy}>
          Goal met
        </T>
        <View style={[st.key, { backgroundColor: BELOW }]} />
        <T size={12} w={600} color={ch.mutedOnNavy}>
          Below goal
        </T>
        <T size={12} w={600} color={ch.mutedOnNavy} align="right" style={st.flex}>
          Goal {num(goal)}
        </T>
      </View>
    </Navy>
  );
}

/** Where my activity comes from: source, last sync, status, and the manual way. */
export function SourceCard({ s, activity, day, canAdd }: { s: FitnessState; activity: Activity; day: string; canAdd: boolean }) {
  const toast = useToast();
  const [value, setValue] = useState<string | null>(null);
  const [denied, setDenied] = useState<Denied | null>(null);
  const on = s.connected.includes(activity);
  const spec = ACTIVITIES[activity];
  const manual = s.mine[activity]?.[day]?.manual ?? 0;
  const save = () => {
    const n = Number((value ?? '').replace(/,/g, '') || 0);
    const r = Number.isFinite(n) ? setManual(activity, day, n) : null;
    if (!r) return setDenied(deny('invalid', 'Enter a number.'));
    if (!r.ok) return setDenied(r);
    setDenied(null);
    setValue(null);
    toast.show(n ? 'Added as Manual' : 'Manual activity cleared', undefined, BAR);
  };
  return (
    <>
      <Rows>
        <Row
          left={<IconDot icon="sync-outline" />}
          title={healthName}
          sub={s.syncing ? 'Syncing now' : s.syncError ? s.syncError : on ? (s.lastSync ? `Last synced ${syncedAt(s.lastSync)}` : 'Connected, not synced yet') : 'Not connected for this activity'}
          right={on ? <Btn small kind="grey" label="Sync" busy={s.syncing} onPress={() => syncHealth(true)} a11y={`Sync ${healthName} now`} /> : <Btn small kind="navy" label="Connect" onPress={() => router.push({ pathname: '/challenge/fitness/connect', params: { activity } })} />}
        />
        {canAdd && <Row left={<IconDot icon="create-outline" />} title="Add activity by hand" sub={manual ? `${num(manual)} ${spec.unit} added today. Not ranked.` : 'Shown as Manual. It never counts for rankings.'} right={<Btn small kind="grey" label={manual ? 'Change' : 'Add'} onPress={() => setValue(manual ? String(manual) : '')} a11y="Add today's activity by hand" />} />}
      </Rows>
      <Sheet visible={value !== null} onClose={() => setValue(null)} title="Add activity by hand" denied={denied} footer={<Btn label="Save for today" onPress={save} />}>
        <Field label={`Today, in ${spec.unit}`}>
          <Input value={value ?? ''} onChangeText={setValue} keyboardType="decimal-pad" placeholder="0" accessibilityLabel={`Today's activity in ${spec.unit}`} />
        </Field>
        <Muted size={14}>It shows as Manual next to your progress. Streaks, rankings and shared totals only use synced activity.</Muted>
      </Sheet>
    </>
  );
}
export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={st.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <T size={12} w={600} color={ch.muted} numberOfLines={1}>
        {label}
      </T>
      <Heavy size={21} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Heavy>
    </View>
  );
}
export const Stats = ({ children }: { children: React.ReactNode }) => <View style={st.stats}>{children}</View>;
export const ManualPill = ({ value, activity }: { value: number; activity: Activity }) => <Pill label={`${num(value)} ${ACTIVITIES[activity].unit} manual`} />;
/** Two big actions on the Fitness page. */
export function ActionCard({ title, sub, icon, lime, onPress }: { title: string; sub: string; icon: 'people' | 'pulse'; lime?: boolean; onPress: () => void }) {
  const fg = lime ? ch.navy : ch.white;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} style={({ pressed }) => [st.action, { backgroundColor: lime ? ch.neon : ch.navy }, pressed && { opacity: 0.8 }]}>
      <View style={[st.ring, { borderColor: lime ? ch.navy : ch.neon }]}>
        <Ionicons name={icon === 'people' ? 'people-outline' : 'pulse-outline'} size={22} color={lime ? ch.navy : ch.neon} />
      </View>
      <View style={st.flex} />
      <Heavy size={19} color={fg}>
        {title}
      </Heavy>
      <T size={13} w={600} color={lime ? ch.navy : ch.mutedOnNavy}>
        {sub}
      </T>
    </Pressable>
  );
}
const CHART = 130;
const BELOW = '#8592B8';
const st = StyleSheet.create({
  flex: { flex: 1 },
  chart: { flexDirection: 'row', height: CHART + 24, alignItems: 'flex-end', gap: 4 },
  goal: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: ch.mutedOnNavy },
  col: { flex: 1, alignItems: 'center', gap: 4 },
  val: { backgroundColor: ch.navy, paddingHorizontal: 2 },
  bar: { width: 22, borderRadius: 6 },
  days: { flexDirection: 'row', gap: 4, marginTop: 8 },
  day: { flex: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  key: { width: 12, height: 12, borderRadius: 3 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, minWidth: 0, backgroundColor: ch.card, borderRadius: 16, borderWidth: 1, borderColor: ch.border, padding: 12, gap: 2 },
  action: { flex: 1, minWidth: 0, minHeight: 156, borderRadius: 20, padding: 16, gap: 3 },
  ring: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
