import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { SKILL_LEVELS } from '@/components/ui/SkillLevel';
import { OPEN_CHALLENGE_SPORTS, openFormat, openFormatsOf } from '@/config/challengeFormats';
import { interestSport } from '@/config/challengeSports';
import { T } from '@/screens/onboarding/kit';
import { ymdOf } from '@/services/challengeBrowse';
import { matchStart } from '@/services/challengeLifecycle';
import { createOpenChallenge, OPEN_LIMITS, stepProblems, type OpenDraft } from '@/services/openChallenges';
import { groundById, groundsAt } from '@/services/teamChallenges';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { DateField } from './DateField';
import { fmtTime, suggestSlots } from './logic';
import { formatName, people, stamp, whenOf } from './openParts';
import { sportName } from './parts';
import { TIMES } from './PlayerChallengeSheet';
import { Btn, ChipRow, Choice, Field, goBack, Input, Muted, Navy, Page, Radio, Row, Rows, Seg, Stepper, useRun, Wrap } from './ui';

const HOUR = 3600000;
const STEPS = ['Details', 'Participants', 'Schedule', 'Review'];
const CLOSES = [
  { h: 2, label: '2 hours before' },
  { h: 12, label: '12 hours before' },
  { h: 24, label: '1 day before' },
  { h: 48, label: '2 days before' },
];
type Form = Omit<OpenDraft, 'deadline'> & { closes: number };

/** /challenge/open/new: details, participants, schedule, review, publish. */
export function OpenCreateScreen() {
  const { user } = useSession();
  const { centre } = useJoin();
  const { busy, run } = useRun();
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [f, setF] = useState<Form>(() => {
    const sport = interestSport(user?.skills?.map((k) => k.sport) ?? []) ?? OPEN_CHALLENGE_SPORTS[0]!;
    const fm = openFormatsOf(sport)[0]!;
    const slot = suggestSlots()[0]!;
    return { title: '', sport, format: fm.id, description: '', rules: '', skill: 'any', ages: 'any', mode: 'individual', max: fm.players, slots: fm.players - 1, approval: false, closes: 12, date: slot.date, time: slot.time, groundId: '', city: 'Kochi' };
  });
  const grounds = useMemo(() => groundsAt(f.sport, f.date, f.time, centre), [f.sport, f.date, f.time, centre]);
  // The chosen venue while it is free; otherwise the nearest free one.
  const ground = grounds.find((g) => g.id === f.groundId && g.free) ?? grounds.find((g) => g.free);
  const draft: OpenDraft = { ...f, groundId: ground?.id ?? '', deadline: matchStart(f) - f.closes * HOUR };
  const fmt = openFormat(f.sport, f.format)!;
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const sized = (sport: string, id: string, mode = f.mode): Partial<Form> => {
    const x = openFormat(sport, id)!;
    const m = x.teams ? mode : 'individual';
    const max = m === 'team' ? 2 : x.players;
    return { sport, format: id, mode: m, max, slots: max - 1 };
  };
  const errs = tried && step < 3 ? stepProblems(draft, step as 0 | 1 | 2) : {};
  const [bounds] = useState(() => ({ min: ymdOf(new Date()), max: ymdOf(new Date(Date.now() + 90 * 86400000)) }));
  const back = useCallback(() => (step ? (setStep(step - 1), setTried(false)) : goBack('/challenge/open')), [step]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => (back(), true));
      return () => sub.remove();
    }, [back]),
  );
  const next = () => {
    if (step < 3) {
      if (Object.keys(stepProblems(draft, step as 0 | 1 | 2)).length) return setTried(true);
      setTried(false);
      return setStep(step + 1);
    }
    if (user) run('publish', () => createOpenChallenge(user, draft), (c) => router.replace({ pathname: '/challenge/open/[id]', params: { id: c.id } }), 'Published. Players can join now.');
  };
  const kept = f.max - f.slots;

  return (
    <Page
      key={step}
      title="New open challenge"
      sub={`Step ${step + 1} of 4 · ${STEPS[step]}`}
      steps={[step + 1, 4]}
      onBack={back}
      footer={
        <>
          {step > 0 && <Btn kind="grey" label="Back" onPress={back} />}
          <Btn flex label={step === 3 ? 'Publish challenge' : `Next: ${STEPS[step + 1]!.toLowerCase()}`} busy={busy === 'publish'} onPress={next} />
        </>
      }
    >
      {step === 0 && (
        <>
          <Field label="Title" error={errs.title}>
            <Input value={f.title} onChangeText={(title) => set({ title })} placeholder="Sunday 7-a-side" maxLength={OPEN_LIMITS.title} error={!!errs.title} accessibilityLabel="Title" />
          </Field>
          <Field label="Sport">
            <ChipRow>
              {OPEN_CHALLENGE_SPORTS.map((x) => (
                <Choice key={x} label={sportName(x)} on={x === f.sport} onPress={() => set(sized(x, openFormatsOf(x)[0]!.id))} />
              ))}
            </ChipRow>
          </Field>
          <Field label="Format" error={errs.format}>
            <Wrap>
              {openFormatsOf(f.sport).map((x) => (
                <Choice key={x.id} label={x.label} on={x.id === f.format} onPress={() => set(sized(f.sport, x.id))} />
              ))}
            </Wrap>
          </Field>
          <Field label="Skill level">
            <Wrap>
              {[{ id: 'any' as const, label: 'Any level' }, ...SKILL_LEVELS].map((l) => (
                <Choice key={l.id} label={l.label} on={f.skill === l.id} onPress={() => set({ skill: l.id })} />
              ))}
            </Wrap>
          </Field>
          <Field label="Description (optional)" error={errs.description}>
            <Input value={f.description} onChangeText={(description) => set({ description })} placeholder="What to expect" multiline maxLength={OPEN_LIMITS.text} accessibilityLabel="Description, optional" />
          </Field>
          <Field label="Rules (optional)" error={errs.rules}>
            <Input value={f.rules} onChangeText={(rules) => set({ rules })} placeholder="Shoes, timing, substitutions" multiline maxLength={OPEN_LIMITS.text} accessibilityLabel="Rules, optional" />
          </Field>
        </>
      )}
      {step === 1 && (
        <>
          <Field label="Who can join" error={errs.mode}>
            {fmt.teams ? (
              <Seg label="Who can join" value={f.mode} onChange={(m) => set(sized(f.sport, f.format, m))} items={[{ key: 'individual', label: 'Individual players' }, { key: 'team', label: 'Teams' }]} />
            ) : (
              <Muted>{fmt.label} is for individual players.</Muted>
            )}
          </Field>
          <Field label="Places" error={errs.max ?? errs.slots}>
            <Rows>
              <Stepper title={`Maximum ${people(f, 2)}`} sub={f.mode === 'individual' ? `${fmt.label} needs ${fmt.players} players` : undefined} value={f.max} min={OPEN_LIMITS.min} max={OPEN_LIMITS.max} onChange={(max) => set({ max, slots: Math.max(1, Math.min(max - 1, f.slots + (max - f.max))) })} />
              <Stepper title="Open to the public" sub={`${kept} kept for ${f.mode === 'team' ? 'your own' : 'you and your own'} ${people(f, kept)}`} value={f.slots} min={1} max={f.max - 1} onChange={(slots) => set({ slots })} />
            </Rows>
          </Field>
          <Field label="Age">
            <Wrap>
              <Choice label="All ages" on={f.ages === 'any'} onPress={() => set({ ages: 'any' })} />
              <Choice label="Under 18" on={f.ages === 'u18'} onPress={() => set({ ages: 'u18' })} />
              <Choice label="18 and over" on={f.ages === '18plus'} onPress={() => set({ ages: '18plus' })} />
            </Wrap>
            <Muted>Players under 18 always need guardian consent.</Muted>
          </Field>
          <Field label="How people join">
            <Rows>
              <Radio title="Join automatically" sub="They are in as soon as they tap Join" on={!f.approval} onPress={() => set({ approval: false })} />
              <Radio title="You approve each request" sub="They tap Request to join and wait for you" on={f.approval} onPress={() => set({ approval: true })} />
            </Rows>
          </Field>
          <Field label="Registration closes">
            <Wrap>
              {CLOSES.map((x) => (
                <Choice key={x.h} label={x.label} on={x.h === f.closes} onPress={() => set({ closes: x.h })} />
              ))}
            </Wrap>
          </Field>
        </>
      )}
      {step === 2 && (
        <>
          <Field label="When" error={errs.when ?? errs.deadline}>
            <DateField label="Date" value={f.date} min={bounds.min} max={bounds.max} onChange={(date) => set({ date })} />
          </Field>
          <Field label="Time">
            <Wrap>
              {TIMES.map((x) => (
                <Choice key={x} label={fmtTime(x)} on={x === f.time} onPress={() => set({ time: x })} />
              ))}
            </Wrap>
          </Field>
          <Field label="Venue in Kochi" error={errs.venue ?? (ground ? undefined : 'Every venue is booked then. Choose another time.')}>
            <Rows>
              {grounds.map((g) => (
                <Radio key={g.id} title={g.name} sub={`${g.kind} · ${g.area}${g.distanceKm !== undefined ? ` · ${g.distanceKm.toFixed(1)} km` : ''} · ${g.free ? `free at ${fmtTime(f.time)}` : 'booked'}`} on={g.id === ground?.id} disabled={!g.free} onPress={() => set({ groundId: g.id })} />
              ))}
            </Rows>
          </Field>
          {!errs.deadline && <Muted>Registration closes {stamp(draft.deadline)}.</Muted>}
        </>
      )}
      {step === 3 && (
        <>
          <Navy>
            <T size={12} w={800} color={ch.neon} em={0.06} upper>
              {formatName(f)}
            </T>
            <Heavy size={26} color={ch.white}>
              {f.title}
            </Heavy>
            <T size={15} w={500} color={ch.mutedOnNavy}>
              {whenOf(f)} · {ground?.name}
            </T>
          </Navy>
          <Rows>
            {(
              [
                ['Skill level and age', `${SKILL_LEVELS.find((l) => l.id === f.skill)?.label ?? 'Any level'} · ${f.ages === 'any' ? 'all ages' : f.ages === 'u18' ? 'under 18' : '18 and over'}`, 0],
                ['Participants', `${f.max} ${people(f, f.max)} · ${f.slots} public slot${f.slots === 1 ? '' : 's'}`, 1],
                ['Joining', f.approval ? 'You approve each request' : 'Automatic', 1],
                ['Registration closes', stamp(draft.deadline), 1],
                ['Venue', ground ? `${ground.name}, ${groundById(ground.id).area}` : '', 2],
              ] as const
            ).map(([a, b, to]) => (
              <Row key={a} title={b} sub={a} right={<Btn small kind="text" label="Edit" a11y={`Edit ${a.toLowerCase()}`} onPress={() => setStep(to)} />} />
            ))}
          </Rows>
          <View>
            <Muted size={14}>Once published, anyone who meets the age and skill rules can see and join this challenge. You can close registration or cancel at any time.</Muted>
          </View>
        </>
      )}
    </Page>
  );
}
