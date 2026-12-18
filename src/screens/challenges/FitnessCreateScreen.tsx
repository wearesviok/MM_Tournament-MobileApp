import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { ACTIVITIES, ACTIVITY_IDS, addDays, dayOf, draftProblems, DURATIONS, MAX_DAYS, MAX_GROUP, num, type Activity, type FitnessDraft, type FitnessFormat } from '@/fitness/model';
import { T } from '@/screens/onboarding/kit';
import { createFitnessChallenge } from '@/services/fitnessChallenges';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { DateField } from './DateField';
import { rangeOf } from './fitnessParts';
import { PeoplePicker, type Pickable } from './PeoplePicker';
import { Btn, ChipRow, Choice, Field, goBack, Input, Muted, Navy, Page, Person, Rows, Seg, Stepper, useRun, Wrap } from './ui';

const FORMATS: { key: FitnessFormat; label: string }[] = [
  { key: 'solo', label: 'Solo' },
  { key: 'couple', label: 'Couple' },
  { key: 'group', label: 'Group' },
];
/** Days from `today` to the next Monday (1 to 7). */
const toMonday = () => ((8 - new Date().getDay()) % 7) || 7;

/** /challenge/fitness/new: "Challenge someone" starts with who, "Create my challenge" with the goal. */
export function FitnessCreateScreen() {
  const q = useLocalSearchParams<{ format?: string; activity?: string; invite?: string }>();
  const { user } = useSession();
  const { busy, run, refuse } = useRun();
  const [today] = useState(() => dayOf(new Date()));
  const inviteFirst = q.invite === '1';
  const [format, setFormat] = useState<FitnessFormat>(FORMATS.find((f) => f.key === q.format)?.key ?? 'solo');
  const [who, setWho] = useState<Pickable[]>([]);
  const [activity, setActivity] = useState<Activity>(ACTIVITY_IDS.find((a) => a === q.activity) ?? 'steps');
  const spec = ACTIVITIES[activity];
  const [goal, setGoal] = useState(spec.presets[3]!);
  const [ownGoal, setOwnGoal] = useState(false);
  const [days, setDays] = useState(7);
  const [ownDays, setOwnDays] = useState(false);
  const [start, setStart] = useState(today);
  const [ownStart, setOwnStart] = useState(false);
  const [name, setName] = useState('');
  const [at, setAt] = useState(0);
  const steps = format === 'solo' ? (['goal'] as const) : inviteFirst ? (['who', 'goal'] as const) : (['goal', 'who'] as const);
  const step = steps[Math.min(at, steps.length - 1)]!;
  const last = at >= steps.length - 1;
  const draft: FitnessDraft = { name: format === 'group' ? name : undefined, activity, goal, days, start, format, invite: format === 'solo' ? [] : who };
  const problems = draftProblems(draft, user?.id ?? '', today);
  const back = useCallback(() => (at ? setAt(at - 1) : goBack('/challenge/fitness')), [at]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => (back(), true));
      return () => sub.remove();
    }, [back]),
  );
  const next = () => {
    const here = step === 'who' ? problems.invite : (problems.goal ?? problems.days ?? problems.start);
    if (here) return refuse({ ok: false, code: 'invalid', message: here });
    if (!last) return setAt(at + 1);
    if (user) run('make', () => createFitnessChallenge(user, draft), (c) => router.replace({ pathname: '/challenge/fitness/[id]', params: { id: c.id } }), format === 'solo' ? 'Challenge created' : 'Challenge sent');
  };
  const pickFormat = (f: FitnessFormat) => {
    setFormat(f);
    if (f === 'couple') setWho((w) => w.slice(0, 1));
    setAt(0);
  };
  const pickActivity = (a: Activity) => {
    setActivity(a);
    setGoal(ACTIVITIES[a].presets[3]!);
    setOwnGoal(false);
  };
  const people = format === 'solo' ? 1 : who.length + 1;
  const starts = [
    { label: 'Today', v: today },
    { label: 'Tomorrow', v: addDays(today, 1) },
    { label: 'Next Monday', v: addDays(today, toMonday()) },
  ].filter((x, i, l) => l.findIndex((y) => y.v === x.v) === i);

  return (
    <Page
      key={step}
      title={inviteFirst ? 'Challenge someone' : 'Create my challenge'}
      sub={steps.length > 1 ? `Step ${at + 1} of 2 · ${step === 'who' ? 'Who is in' : 'The goal'}` : 'Set your daily goal'}
      steps={steps.length > 1 ? [at + 1, 2] : undefined}
      onBack={back}
      footer={<Btn flex busy={busy === 'make'} onPress={next} label={!last ? (step === 'who' ? 'Next: set the goal' : 'Next: invite') : format === 'solo' ? 'Create challenge' : 'Create and invite'} />}
    >
      {at === 0 && (
        <Field label="Format">
          <Seg label="Format" items={inviteFirst ? FORMATS.slice(1) : FORMATS} value={format} onChange={pickFormat} />
        </Field>
      )}
      {step === 'who' && (
        <>
          {who.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.picked} accessibilityLabel={`${who.length} chosen`}>
              {[{ id: user?.id ?? 'me', name: 'You', initials: (user?.name ?? 'You').split(/\s+/).map((w) => w[0]).join('').slice(0, 2) }, ...who].map((p) => (
                <View key={p.id} style={st.mini}>
                  <Person id={p.id} name={p.name} initials={p.initials} size={48} />
                  <T size={12} w={700} color={ch.text} numberOfLines={1}>
                    {p.name.split(/\s+/)[0]}
                  </T>
                </View>
              ))}
            </ScrollView>
          )}
          {format === 'group' && (
            <Field label="Group name (optional)">
              <Input value={name} onChangeText={setName} placeholder="Morning walkers" maxLength={40} accessibilityLabel="Group name, optional" />
            </Field>
          )}
          <PeoplePicker key={format} value={who} onChange={setWho} max={format === 'couple' ? 1 : MAX_GROUP - 1} />
          <Muted>Players under 18 need guardian consent before they can join.</Muted>
        </>
      )}
      {step === 'goal' && (
        <>
          <Field label="Activity">
            <ChipRow>
              {ACTIVITY_IDS.map((a) => (
                <Choice key={a} label={ACTIVITIES[a].label} on={a === activity} onPress={() => pickActivity(a)} />
              ))}
            </ChipRow>
          </Field>
          <Field label={`Daily goal, ${spec.unit}`}>
            <Wrap>
              {spec.presets.map((p) => (
                <Choice key={p} label={num(p)} on={!ownGoal && p === goal} onPress={() => (setGoal(p), setOwnGoal(false))} />
              ))}
              <Choice label="Custom" on={ownGoal} onPress={() => setOwnGoal(true)} />
            </Wrap>
            {ownGoal && (
              <Rows>
                <Stepper title="Every day" sub={spec.unit} value={goal} text={num(goal)} min={spec.min} max={spec.max} step={spec.step} onChange={setGoal} />
              </Rows>
            )}
          </Field>
          <Field label="Duration">
            <Wrap>
              {DURATIONS.map((d) => (
                <Choice key={d} label={`${d} day${d === 1 ? '' : 's'}`} on={!ownDays && d === days} onPress={() => (setDays(d), setOwnDays(false))} />
              ))}
              <Choice label="Custom" on={ownDays} onPress={() => setOwnDays(true)} />
            </Wrap>
            {ownDays && (
              <Rows>
                <Stepper title="Days" sub={`Up to ${MAX_DAYS}`} value={days} min={1} max={MAX_DAYS} onChange={setDays} />
              </Rows>
            )}
          </Field>
          <Field label="Starts">
            <Wrap>
              {starts.map((x) => (
                <Choice key={x.label} label={x.label} on={!ownStart && x.v === start} onPress={() => (setStart(x.v), setOwnStart(false))} />
              ))}
              <Choice label="Pick a date" on={ownStart} onPress={() => setOwnStart(true)} />
            </Wrap>
            {ownStart && <DateField label="Start date" value={start} min={today} max={addDays(today, 60)} onChange={setStart} />}
          </Field>
          <Navy>
            <T size={13} w={700} color={ch.mutedOnNavy}>
              {people === 1 ? 'Total target' : 'Total target for each person'}
            </T>
            <Heavy size={32} color={ch.white} numberOfLines={1} adjustsFontSizeToFit>
              {num(goal * days)} {spec.unit}
            </Heavy>
            <T size={14} w={600} color={ch.neon}>
              {num(goal)} {spec.per} · {days} day{days === 1 ? '' : 's'}
            </T>
            <T size={14} w={500} color={ch.mutedOnNavy}>
              {rangeOf({ start, days })}
              {people > 1 ? ` · together ${num(goal * days * people)}` : ''}
            </T>
          </Navy>
        </>
      )}
    </Page>
  );
}
const st = StyleSheet.create({ picked: { gap: 8 }, mini: { width: 60, alignItems: 'center', gap: 4 } });
