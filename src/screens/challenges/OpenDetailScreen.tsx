import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import type { Done } from '@/services/challengeRules';
import { answerRequest, bindOpenUser, cancelOpenChallenge, closeRegistration, getOpenChallenge, joinOpenChallenge, myPart, openState, recordOpenResult, removeParticipant, withdrawOpenChallenge, type OpenChallenge, type OpenPerson } from '@/services/openChallenges';
import { groundById } from '@/services/teamChallenges';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { formatName, people, Seats, stamp, whenOf } from './openParts';
import { Btn, Confirm, Empty, goBack, InfoRow, Level, Muted, Navy, Page, Person, Pill, Radio, RoundBtn, Row, Rows, Section, Sheet, useRun } from './ui';

const AGES = { any: 'All ages', u18: 'Under 18', '18plus': '18 and over' } as const;

/** /challenge/open/[id]: join, withdraw and see who is in; the organizer manages the same page. */
export function OpenDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, isGuest } = useSession();
  const { busy, run } = useRun();
  const [c, setC] = useState<OpenChallenge | null | undefined>(undefined);
  const [loadedAt, setLoadedAt] = useState(0);
  const [ask, setAsk] = useState<Parameters<typeof Confirm>[0]['ask']>(null);
  const [all, setAll] = useState(false);
  const [result, setResult] = useState<{ winner: string | null } | null>(null);
  const load = useCallback(() => {
    bindOpenUser(isGuest ? null : user);
    return getOpenChallenge(String(id), user?.id).then((x) => (setLoadedAt(Date.now()), setC(x)));
  }, [id, user, isGuest]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  const back = () => goBack('/challenge/open');
  if (!c)
    return (
      <Page title="Open challenge" onBack={back}>
        {c === null ? <Empty icon="search-outline" title="Not found" text="This challenge is no longer available." /> : <Skeleton width="100%" height={260} r={20} />}
      </Page>
    );
  const part = myPart(c, user?.id);
  const mine = part === 'organizer';
  const st8 = openState(c);
  const g = groundById(c.groundId);
  const before = !c.cancelled && st8 !== 'played';
  const canLeave = before && loadedAt < c.deadline && (part === 'joined' || part === 'requested');
  const act = (key: string, p: () => Promise<Done<OpenChallenge>>, say?: string) => user && run(key, p, () => load(), say);
  const status = st8 === 'cancelled' ? 'Cancelled' : part === 'joined' ? "You're in" : part === 'requested' ? 'Waiting for the organizer' : part === 'rejected' ? 'Not approved' : part === 'removed' ? 'Removed by the organizer' : mine ? 'You organize this' : part === 'withdrawn' ? 'You withdrew' : st8 === 'open' ? 'Open to join' : st8 === 'full' ? 'Full' : st8 === 'closed' ? 'Registration closed' : 'Played';
  const winner = c.participants.find((p) => p.id === c.result?.winner);
  const shown = all ? c.participants : c.participants.slice(0, 5);
  const line = (p: OpenPerson, right?: React.ReactNode) => <Row key={p.id} left={<Person id={p.id} name={p.name} initials={p.initials} />} title={p.id === user?.id ? 'You' : p.name} verified={p.verified} sub={p.id === c.organizer.id ? 'Organizer' : p.detail} right={right} />;

  return (
    <Page title={c.title} sub={mine ? 'You are the organizer' : formatName(c)} onBack={back}>
      <Navy>
        <T size={13} w={800} color={ch.neon}>
          {status}
        </T>
        <Seats c={c} />
      </Navy>
      {c.result && (
        <Rows>
          <InfoRow icon="trophy-outline" title={winner ? (winner.id === user?.id ? 'You won' : `Winner: ${winner.name}`) : 'Played, no winner'} sub={`Recorded by ${mine ? 'you' : c.organizer.name}`} />
        </Rows>
      )}
      {mine && st8 === 'played' && !c.result && <Btn label="Add the result" icon="trophy-outline" onPress={() => setResult({ winner: null })} />}
      {mine && before && c.approval && (
        <Section title="Requests" right={<Muted>{c.requests.length} waiting</Muted>}>
          {c.requests.length ? (
            <Rows>
              {c.requests.map((p) =>
                line(
                  p,
                  <View style={st.two}>
                    <RoundBtn icon="close" label={`Reject ${p.name}`} disabled={!!busy} onPress={() => act(p.id, () => answerRequest(user!, c.id, p.id, false), `${p.name} was told`)} />
                    <RoundBtn icon="checkmark" kind="lime" label={`Approve ${p.name}`} disabled={!!busy} onPress={() => act(p.id, () => answerRequest(user!, c.id, p.id, true), `${p.name} is in`)} />
                  </View>,
                ),
              )}
            </Rows>
          ) : (
            <Muted size={14}>New requests show here.</Muted>
          )}
        </Section>
      )}
      {part === 'none' || part === 'withdrawn' ? st8 === 'open' && <Btn label={c.approval ? 'Request to join' : 'Join'} busy={busy === 'join'} onPress={() => act('join', () => joinOpenChallenge(user!, c.id), c.approval ? 'Request sent to the organizer' : "You're in. See it in My challenges.")} /> : null}
      <Rows>
        <InfoRow icon="calendar-outline" title={whenOf(c)} sub="Date and time" />
        <InfoRow icon="location-outline" title={g.name} sub={`${g.area}, ${c.city}`} action="Map" onAction={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lng}`)} />
        <InfoRow icon="time-outline" title={stamp(c.deadline)} sub="Registration closes" />
        <InfoRow icon="people-outline" title={`${c.mode === 'team' ? 'Teams' : 'Individual players'} · ${AGES[c.ages]}`} sub={c.approval ? (mine ? 'You approve each request' : 'The organizer approves each request') : 'Join automatically'} />
        {!mine && line(c.organizer)}
      </Rows>
      {(!!c.description || !!c.rules) && (
        <Section title="About and rules" right={<Level level={c.skill} />} gap={8}>
          {!!c.description && (
            <T size={15} w={500} color={ch.text}>
              {c.description}
            </T>
          )}
          {!!c.rules && (
            <T size={15} w={500} color={ch.text}>
              {c.rules}
            </T>
          )}
        </Section>
      )}
      <Section title="Participants" right={<Muted>{`${c.participants.length} ${people(c, c.participants.length)}`}</Muted>}>
        <Rows>
          {shown.map((p) =>
            line(
              p,
              mine && before && p.id !== c.organizer.id ? (
                <Btn small kind="grey" label="Remove" a11y={`Remove ${p.name}`} onPress={() => setAsk({ title: `Remove ${p.name}?`, text: 'They will be told, and their slot opens up again.', yes: 'Remove', run: () => act(p.id, () => removeParticipant(user!, c.id, p.id), `${p.name} removed`) })} />
              ) : p.id === user?.id && !mine ? (
                <Pill label="Joined" tone="ok" />
              ) : undefined,
            ),
          )}
        </Rows>
        {!all && c.participants.length > 5 && <Btn small kind="grey" label={`See all ${c.participants.length}`} onPress={() => setAll(true)} />}
      </Section>
      {canLeave && (
        <View style={st.col}>
          <Btn kind="danger" label={part === 'requested' ? 'Withdraw request' : 'Withdraw'} busy={busy === 'leave'} onPress={() => setAsk({ title: 'Withdraw from this challenge?', text: 'Your slot goes to someone else. You can join again while there is room.', yes: 'Withdraw', run: () => act('leave', () => withdrawOpenChallenge(user!, c.id), 'You withdrew') })} />
          <Muted center>You can withdraw until registration closes.</Muted>
        </View>
      )}
      {mine && before && (
        <View style={st.col}>
          {(st8 === 'open' || st8 === 'full') && <Btn kind="navy" label="Close registration" busy={busy === 'close'} onPress={() => act('close', () => closeRegistration(user!, c.id), 'Registration closed')} />}
          <Btn kind="danger" label="Cancel challenge" busy={busy === 'cancel'} onPress={() => setAsk({ title: 'Cancel this challenge?', text: 'Everyone who joined or asked to join is told. This cannot be undone.', yes: 'Cancel it', run: () => act('cancel', () => cancelOpenChallenge(user!, c.id), 'Challenge cancelled') })} />
        </View>
      )}
      <Confirm ask={ask} onClose={() => setAsk(null)} />
      <Sheet
        visible={!!result}
        onClose={() => setResult(null)}
        title="Who won?"
        footer={
          <Btn
            label="Save result"
            onPress={() => {
              const w = result?.winner ?? null;
              setResult(null);
              act('result', () => recordOpenResult(user!, c.id, w), 'Result saved');
            }}
          />
        }
      >
        <Rows>
          <Radio title="Played, no single winner" on={result?.winner === null} onPress={() => setResult({ winner: null })} />
          {c.participants.map((p) => (
            <Radio key={p.id} title={p.id === user?.id ? 'You' : p.name} on={result?.winner === p.id} onPress={() => setResult({ winner: p.id })} />
          ))}
        </Rows>
      </Sheet>
    </Page>
  );
}
const st = StyleSheet.create({ two: { flexDirection: 'row', gap: 8 }, col: { gap: 10 } });
