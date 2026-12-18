import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { ACTIVITIES, barsOf, combinedOf, dayNumber, endOf, joined, MAX_GROUP, num, pct, phaseOf, progressOf, rankingOf, titleOfGoal, type FitnessChallenge } from '@/fitness/model';
import { T } from '@/screens/onboarding/kit';
import type { Done } from '@/services/challengeRules';
import { answerFitnessInvite, cancelFitness, healthName, inviteMembers, leaveFitness, logsFor, previewFitnessReply, removeMember } from '@/services/fitnessChallenges';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { DayChart, FORMAT, ManualPill, rangeOf, SourceCard, Stat, Stats } from './fitnessParts';
import { useFitnessData } from './FitnessScreen';
import { PeoplePicker, type Pickable } from './PeoplePicker';
import { shortDate } from './TeamChallengeList';
import { Bar, Btn, Card, Confirm, DevReply, Empty, goBack, InfoRow, Muted, Navy, Page, Person, Pill, RoundBtn, Row, Rows, Section, Sheet, useRun } from './ui';

const nice = (n: number) => num(n >= 100 ? Math.round(n) : Math.round(n * 10) / 10);

/** /challenge/fitness/[id]: progress for Solo, Couple and Group, the people in it, and where the activity comes from. */
export function FitnessDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, user, meId, today } = useFitnessData();
  const { busy, run } = useRun();
  const [week, setWeek] = useState(0);
  const [ask, setAsk] = useState<Parameters<typeof Confirm>[0]['ask']>(null);
  const [adding, setAdding] = useState<Pickable[] | null>(null);
  const back = () => goBack('/challenge/fitness');
  const c = s.challenges.find((x) => x.id === id);
  if (!c || !user)
    return (
      <Page title="Fitness challenge" onBack={back}>
        {s.ready ? <Empty icon="search-outline" title="Not found" text="This challenge is no longer available." /> : <Skeleton width="100%" height={220} r={20} />}
      </Page>
    );
  const spec = ACTIVITIES[c.activity];
  const phase = phaseOf(c, today);
  const solo = c.format === 'solo';
  const mine = c.organizerId === meId;
  const my = c.members.find((m) => m.id === meId);
  const logs = logsFor(c, s, meId);
  const p = progressOf(c, logs[meId], today);
  const all = combinedOf(c, logs, today);
  const day = solo ? { now: p.today.verified + p.today.manual, goal: c.goal } : { now: all.today, goal: all.todayTarget };
  const whole = solo ? { now: p.total.verified + p.total.manual, goal: p.target, streak: p.streak } : { now: all.total, goal: all.target, streak: all.streak };
  const ids = joined(c).map((m) => m.id);
  const chart = barsOf(c, (d) => (solo ? (logs[meId]?.[d]?.verified ?? 0) + (logs[meId]?.[d]?.manual ?? 0) : ids.reduce((n, x) => n + (logs[x]?.[d]?.verified ?? 0), 0)), day.goal, today, week);
  const invited = c.members.filter((m) => m.state === 'invited');
  const ranking = rankingOf(c, logs, today);
  const act = (key: string, f: () => Promise<Done<FitnessChallenge>>, say?: string, ok?: () => void) => run(key, f, ok, say);
  const title = c.name ?? titleOfGoal(c);
  const host = c.members.find((m) => m.id === c.organizerId);
  const sub = `${c.format === 'group' ? `Group of ${ids.length}` : FORMAT[c.format]} · ${phase === 'active' ? `day ${dayNumber(c, today)} of ${c.days}` : rangeOf(c)}`;

  // Not in yet (or no longer): the invitation, never other people's numbers.
  if (my?.state !== 'joined')
    return (
      <Page title={title} sub={`${FORMAT[c.format]} · ${rangeOf(c)}`} onBack={back}>
        <Rows>
          <Row left={<Person id={c.organizerId} name={host?.name ?? ''} initials={host?.initials ?? ''} />} title={`${host?.name} invited you`} sub={my?.state === 'invited' ? 'Answer before it ends' : 'You are not in this challenge'} right={<Pill label={my?.state === 'invited' ? 'Pending' : my?.state === 'left' ? 'You left' : my?.state === 'declined' ? 'Declined' : 'Removed'} tone={my?.state === 'invited' ? 'wait' : 'plain'} />} />
          <InfoRow icon="flag-outline" title={titleOfGoal(c)} sub={`${num(c.goal * c.days)} ${spec.unit} each in total`} />
          <InfoRow icon="calendar-outline" title={rangeOf(c)} sub={`${c.days} day${c.days === 1 ? '' : 's'}`} />
          <InfoRow icon="lock-closed-outline" title="What others see" sub="Your daily totals for this activity in this challenge. Nothing else from your health data." />
        </Rows>
        {my?.state === 'invited' && phase !== 'cancelled' && phase !== 'finished' && (
          <View style={st.two}>
            <Btn flex kind="grey" label="Decline" disabled={!!busy} onPress={() => act('no', () => answerFitnessInvite(user, c.id, false), 'Invitation declined', back)} />
            <Btn flex label="Accept" busy={busy === 'yes'} onPress={() => act('yes', () => answerFitnessInvite(user, c.id, true), "You're in")} />
          </View>
        )}
      </Page>
    );

  const connected = s.connected.includes(c.activity);
  const nothing = solo ? whole.now === 0 : !p.hasVerified;
  return (
    <Page title={title} sub={sub} onBack={back}>
      {c.sample && !solo && <Muted>Sample challenge for development: the other people&apos;s numbers are made up. Yours are real.</Muted>}
      {phase === 'cancelled' ? (
        <Empty icon="close-circle-outline" title="Cancelled" text={`${mine ? 'You' : host?.name} cancelled this challenge.`} />
      ) : phase === 'upcoming' ? (
        <Navy>
          <T size={13} w={700} color={ch.mutedOnNavy}>
            Starts
          </T>
          <Heavy size={30} color={ch.white}>
            {shortDate(c.start, true)}
          </Heavy>
          <Targets goal={day.goal} total={whole.goal} unit={spec.unit} />
        </Navy>
      ) : (
        <>
          <Navy>
            <T size={13} w={700} color={ch.mutedOnNavy}>
              {phase === 'finished' ? `Finished ${shortDate(endOf(c), true)}` : solo ? 'Today' : 'Today, together'}
            </T>
            {phase === 'active' && day.now === 0 ? (
              <Heavy size={30} color={ch.white}>
                No activity yet
              </Heavy>
            ) : (
              <View style={st.big}>
                <Heavy size={48} color={ch.white} maxFontSizeMultiplier={1.1}>
                  {nice(phase === 'finished' ? whole.now : day.now)}
                </Heavy>
                <T size={15} w={600} color={ch.mutedOnNavy} style={st.of}>
                  of {num(phase === 'finished' ? whole.goal : day.goal)} {spec.unit}
                </T>
              </View>
            )}
            <Bar h={14} pct={phase === 'finished' ? pct(whole.now, whole.goal) : pct(day.now, day.goal)} label={phase === 'finished' ? 'Whole challenge' : "Today's goal"} />
            {solo && p.today.manual > 0 && phase === 'active' && (
              <T size={13} w={600} color={ch.mutedOnNavy}>
                Includes {nice(p.today.manual)} {spec.unit} added by hand
              </T>
            )}
            {whole.now === 0 && <Targets goal={day.goal} total={whole.goal} unit={spec.unit} />}
          </Navy>
          <Stats>
            {phase === 'active' ? <Stat label="Left today" value={nice(Math.max(0, day.goal - day.now))} /> : <Stat label="Goal days" value={`${p.metDays} of ${c.days}`} />}
            <Stat label="Streak" value={`${whole.streak} day${whole.streak === 1 ? '' : 's'}`} />
            <Stat label="Overall" value={`${Math.floor(pct(whole.now, whole.goal))}%`} />
          </Stats>
        </>
      )}
      {nothing && !connected && (phase === 'active' || phase === 'finished') && (
        <Card>
          <Heavy size={22}>Connect fitness data</Heavy>
          <Muted size={15}>Your activity then fills in by itself and counts for streaks and rankings. We only ask to read the activity you choose.</Muted>
          <Btn label={`Connect ${healthName}`} onPress={() => router.push({ pathname: '/challenge/fitness/connect', params: { activity: c.activity } })} />
        </Card>
      )}
      {nothing && connected && phase === 'active' && <Muted size={14}>{`${healthName} has no ${spec.short.toLowerCase()} activity for these days. If that looks wrong, check that Mera Maidaan may read it in ${healthName}.`}</Muted>}
      {!solo && phase !== 'cancelled' && (
        <Section title={c.format === 'couple' ? 'You two' : 'Leaderboard'} right={<Muted>{num(p.target)} each</Muted>}>
          <Rows>
            {ranking.map((r) => (
              <View key={r.member.id} style={st.member}>
                <T size={18} w={800} color={ch.text} align="center" style={st.rank} accessibilityLabel={r.rank ? `Rank ${r.rank}` : 'Not ranked'}>
                  {r.rank ?? '–'}
                </T>
                <Person id={r.member.id} name={r.member.name} initials={r.member.initials} size={40} />
                <View style={st.flex}>
                  <View style={st.line}>
                    <T size={16} w={700} color={ch.text} numberOfLines={1} style={st.flex}>
                      {r.member.id === meId ? 'You' : r.member.name}
                    </T>
                    <T size={15} w={800} color={ch.text}>
                      {r.rank ? nice(r.total) : 'No data'}
                    </T>
                  </View>
                  <Bar light h={8} pct={r.pct} label={`${r.member.name}: ${Math.round(r.pct)} percent`} />
                  {r.manual > 0 && (
                    <View style={st.manual}>
                      <ManualPill value={r.manual} activity={c.activity} />
                    </View>
                  )}
                </View>
                {mine && c.format === 'group' && r.member.id !== meId && phase !== 'finished' && <RoundBtn icon="remove-circle-outline" label={`Remove ${r.member.name}`} onPress={() => setAsk({ title: `Remove ${r.member.name}?`, text: 'Their activity no longer counts for the group.', yes: 'Remove', run: () => act('remove', () => removeMember(user, c.id, r.member.id), `${r.member.name} removed`) })} />}
              </View>
            ))}
          </Rows>
          <Muted>Only synced activity counts for the total and rankings.</Muted>
        </Section>
      )}
      {invited.length > 0 && phase !== 'cancelled' && (
        <Section title="Invited">
          <Rows>
            {invited.map((m) => (
              <Row key={m.id} left={<Person id={m.id} name={m.name} initials={m.initials} />} title={m.name} sub="Waiting for a reply" right={mine ? <Btn small kind="grey" label="Withdraw" a11y={`Withdraw the invitation to ${m.name}`} onPress={() => act('un', () => removeMember(user, c.id, m.id), 'Invitation withdrawn')} /> : <Pill label="Pending" tone="wait" />} />
            ))}
          </Rows>
          {mine && invited[0] && <DevReply text={`Reply as ${invited[0].name}, whose phone is not connected yet.`} actions={[{ label: 'Accept', onPress: () => act('dev', () => previewFitnessReply(user, c.id, invited[0]!.id, true)) }, { label: 'Decline', onPress: () => act('dev', () => previewFitnessReply(user, c.id, invited[0]!.id, false)) }]} />}
        </Section>
      )}
      {(phase === 'active' || phase === 'finished') && (
        <Section
          title="Daily progress"
          right={
            chart.hasPrev || chart.hasNext ? (
              <View style={st.two}>
                <RoundBtn icon="chevron-back" label="Earlier days" disabled={!chart.hasPrev} onPress={() => setWeek((w) => w - 1)} />
                <RoundBtn icon="chevron-forward" label="Later days" disabled={!chart.hasNext} onPress={() => setWeek((w) => w + 1)} />
              </View>
            ) : undefined
          }
        >
          <DayChart bars={chart.bars} goal={day.goal} activity={c.activity} today={today} title={solo ? 'My activity each day' : 'Everyone together each day'} />
        </Section>
      )}
      {(phase === 'active' || phase === 'finished') && (
        <Section title={solo ? 'Whole challenge' : c.format === 'couple' ? 'Combined goal' : 'Group goal'}>
          <Card>
            <View style={st.line}>
              <T size={16} w={800} color={ch.text} style={st.flex}>
                {nice(whole.now)} of {num(whole.goal)} {spec.unit}
              </T>
              <Muted>{whole.now >= whole.goal ? 'Reached' : `${nice(whole.goal - whole.now)} left`}</Muted>
            </View>
            <Bar light pct={pct(whole.now, whole.goal)} label="Whole challenge" />
            <Muted>
              {rangeOf(c)} · {phase === 'active' ? 'In progress' : whole.now >= whole.goal ? 'Goal reached' : 'Finished, goal not reached'}
            </Muted>
          </Card>
        </Section>
      )}
      {phase !== 'cancelled' && (
        <Section title="Activity source">
          <SourceCard s={s} activity={c.activity} day={today} canAdd={phase === 'active'} />
        </Section>
      )}
      {phase !== 'cancelled' && phase !== 'finished' && (
        <View style={st.col}>
          {mine && c.format === 'group' && ids.length + invited.length < MAX_GROUP && <Btn kind="navy" icon="person-add-outline" label="Invite more people" onPress={() => setAdding([])} />}
          {mine ? (
            <Btn kind="danger" label="Cancel challenge" onPress={() => setAsk({ title: 'Cancel this challenge?', text: solo ? 'Your synced activity stays on this phone.' : 'Everyone in it is told. This cannot be undone.', yes: 'Cancel it', run: () => act('cancel', () => cancelFitness(user, c.id), 'Challenge cancelled') })} />
          ) : (
            <Btn kind="danger" label="Leave challenge" onPress={() => setAsk({ title: 'Leave this challenge?', text: 'Your activity stops counting for it.', yes: 'Leave', run: () => act('leave', () => leaveFitness(user, c.id), 'You left the challenge') })} />
          )}
        </View>
      )}
      <Confirm ask={ask} onClose={() => setAsk(null)} />
      <Sheet
        visible={!!adding}
        onClose={() => setAdding(null)}
        title="Invite more people"
        footer={
          <Btn
            label={adding?.length ? `Invite ${adding.length}` : 'Choose people'}
            disabled={!adding?.length}
            onPress={() => {
              const who = adding ?? [];
              setAdding(null);
              act('invite', () => inviteMembers(user, c.id, who), 'Invitations sent');
            }}
          />
        }
      >
        <PeoplePicker value={adding ?? []} onChange={setAdding} max={MAX_GROUP - ids.length - invited.length} hide={[...ids, ...invited.map((m) => m.id)]} />
      </Sheet>
    </Page>
  );
}
const Targets = ({ goal, total, unit }: { goal: number; total: number; unit: string }) => (
  <View style={st.two}>
    {(
      [
        ['Daily target', goal],
        ['Total target', total],
      ] as const
    ).map(([a, b]) => (
      <View key={a} style={st.flex}>
        <T size={13} w={500} color={ch.mutedOnNavy}>
          {a}
        </T>
        <T size={16} w={800} color={ch.white}>
          {num(b)} {unit}
        </T>
      </View>
    ))}
  </View>
);
const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  two: { flexDirection: 'row', gap: 10 },
  col: { gap: 10 },
  big: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' },
  of: { paddingBottom: 9 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  rank: { width: 22 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  manual: { flexDirection: 'row', marginTop: 6 },
});
