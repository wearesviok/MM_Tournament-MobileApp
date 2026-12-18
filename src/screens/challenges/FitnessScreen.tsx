import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ACTIVITIES, ACTIVITY_IDS, analyticsOf, combinedOf, dayNumber, dayOf, num, pct, phaseOf, progressOf, titleOfGoal, type Activity, type FitnessChallenge } from '@/fitness/model';
import { T } from '@/screens/onboarding/kit';
import { bindFitnessUser, logsFor, syncHealth, useFitness } from '@/services/fitnessChallenges';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { ActionCard, FORMAT, rangeOf, Stat, Stats } from './fitnessParts';
import { openChallenge } from './rowLabels';
import { shortDate } from './TeamChallengeList';
import { TypeBadge } from './TypeBadge';
import { Bar, Btn, Chevron, Choice, IconDot, Muted, Navy, Page, Row, Rows, Section, Wrap } from './ui';

export function useFitnessData() {
  const { user, isGuest } = useSession();
  const s = useFitness();
  const who = isGuest ? null : user;
  useFocusEffect(
    useCallback(() => {
      bindFitnessUser(who).then(() => syncHealth());
    }, [who]),
  );
  return { s, user: who, meId: who?.id ?? '', today: dayOf(new Date()) };
}

/** /challenge/fitness: start one, or carry on with the ones running. */
export function FitnessScreen() {
  const { s, meId, today } = useFitnessData();
  const [kind, setKind] = useState<Activity | null>(null);
  const build = (params: { format?: string; activity?: string; invite?: string }) => router.push({ pathname: '/challenge/fitness/new', params });
  const mine = s.challenges.filter((c) => c.members.find((m) => m.id === meId)?.state === 'joined');
  const running = mine.filter((c) => ['active', 'upcoming'].includes(phaseOf(c, today)));
  const shown = kind ?? s.connected[0];
  const a = shown ? analyticsOf(s.mine[shown], today) : null;

  return (
    <Page title="Fitness challenge" sub="Daily goals, alone or together">
      <View style={st.two}>
        <ActionCard lime icon="people" title="Challenge someone" sub="Invite, then set a goal" onPress={() => build({ format: 'couple', invite: '1' })} />
        <ActionCard icon="pulse" title="Create my challenge" sub="Set your own daily goal" onPress={() => build({ format: 'solo' })} />
      </View>
      {running.length > 0 && (
        <Section title={running.length === 1 ? 'Your active challenge' : 'Your active challenges'}>
          {running.map((c) => (
            <Running key={c.id} c={c} today={today} meId={meId} />
          ))}
        </Section>
      )}
      <Section title="Choose a format">
        <Rows>
          <Row left={<IconDot icon="person-outline" />} title="Solo" sub="Your own daily goal" right={<Chevron />} onPress={() => build({ format: 'solo' })} />
          <Row left={<IconDot icon="heart-outline" />} title="Couple" sub="Two people, your own and a shared goal" right={<Chevron />} onPress={() => build({ format: 'couple', invite: '1' })} />
          <Row left={<IconDot icon="people-outline" />} title="Group" sub="One shared goal, everyone tracked" right={<Chevron />} onPress={() => build({ format: 'group', invite: '1' })} />
        </Rows>
      </Section>
      <Section title="Daily activity goals">
        <Wrap>
          {ACTIVITY_IDS.map((x) => (
            <Btn key={x} small kind="grey" label={ACTIVITIES[x].label} onPress={() => build({ format: 'solo', activity: x })} />
          ))}
        </Wrap>
      </Section>
      {s.connected.length > 0 && a && shown && (
        <Section title="Last 30 days" right={<Muted>Synced activity</Muted>}>
          {s.connected.length > 1 && (
            <Wrap>
              {s.connected.map((x) => (
                <Choice key={x} label={ACTIVITIES[x].short} on={x === shown} onPress={() => setKind(x)} />
              ))}
            </Wrap>
          )}
          {a.activeDays ? (
            <>
              <Stats>
                <Stat label="Daily average" value={num(Math.round(a.average * 10) / 10 >= 100 ? Math.round(a.average) : a.average)} />
                <Stat label="Active days" value={String(a.activeDays)} />
                <Stat label={`Total ${ACTIVITIES[shown].unit}`} value={num(a.total >= 100 ? Math.round(a.total) : a.total)} />
              </Stats>
              {a.best && <Muted>{`Best day: ${num(a.best.v >= 100 ? Math.round(a.best.v) : a.best.v)} ${ACTIVITIES[shown].unit} on ${shortDate(a.best.day, true)}`}</Muted>}
            </>
          ) : (
            <Muted size={14}>No synced activity in the last 30 days.</Muted>
          )}
        </Section>
      )}
    </Page>
  );
}

function Running({ c, today, meId }: { c: FitnessChallenge; today: string; meId: string }) {
  const s = useFitness();
  const logs = logsFor(c, s, meId);
  const p = progressOf(c, logs[meId], today);
  const all = combinedOf(c, logs, today);
  const solo = c.format === 'solo';
  const done = solo ? p.total.verified + p.total.manual : all.total;
  const target = solo ? p.target : all.target;
  const upcoming = phaseOf(c, today) === 'upcoming';
  return (
    <Pressable onPress={() => openChallenge(c.id)} accessibilityRole="button" accessibilityLabel={`${c.name ?? titleOfGoal(c)}, ${FORMAT[c.format]}, ${Math.round(pct(done, target))} percent`}>
      <Navy>
        <View style={st.row}>
          <TypeBadge type="fitness" ring={40} icon={20} stroke={2} />
          <View style={st.flex}>
            <T size={17} w={800} color={ch.white} numberOfLines={1}>
              {c.name ?? titleOfGoal(c)}
            </T>
            <T size={13} w={500} color={ch.mutedOnNavy} numberOfLines={2}>
              {FORMAT[c.format]} · {upcoming ? `starts ${shortDate(c.start, true)}` : `day ${dayNumber(c, today)} of ${c.days}`}{'\n'}
              {rangeOf(c)}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={ch.mutedOnNavy} />
        </View>
        {upcoming ? null : done > 0 ? (
          <>
            <Bar pct={pct(done, target)} label={`${Math.round(pct(done, target))} percent of the whole challenge`} />
            <T size={13} w={600} color={ch.mutedOnNavy}>
              {num(Math.round(done * 10) / 10)} of {num(target)} {ACTIVITIES[c.activity].unit}
              {c.sample && !solo ? ' · sample data' : ''}
            </T>
          </>
        ) : (
          <T size={14} w={600} color={ch.neon}>
            {s.connected.includes(c.activity) ? 'No activity yet.' : 'No activity yet. Connect fitness data to start tracking.'}
          </T>
        )}
      </Navy>
    </Pressable>
  );
}
const st = StyleSheet.create({ two: { flexDirection: 'row', gap: 12 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, flex: { flex: 1, minWidth: 0 } });
