import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { playerFormatsOf } from '@/config/challengeFormats';
import { T } from '@/screens/onboarding/kit';
import { LIFECYCLE, matchStart } from '@/services/challengeLifecycle';
import type { Done } from '@/services/challengeRules';
import { answerPlayerChallenge, cancelPlayerChallenge, confirmPlayerMatch, previewReply, setPartner } from '@/services/playerChallenges';
import { groundById, type TeamChallengeRow } from '@/services/teamChallenges';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { PeoplePicker, type Pickable } from './PeoplePicker';
import { shortDate } from './TeamChallengeList';
import { Btn, Card, Confirm, DevReply, InfoRow, Muted, Navy, Page, Person, Pill, Row, Rows, Section, Sheet, useRun } from './ui';

type Step = { title: string; sub?: string; state: 'done' | 'now' | 'next' };
const timeOf = (ts: number) => {
  const d = new Date(ts);
  return `${shortDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, true)}, ${fmtTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)}`;
};

/** A player challenge up to the moment the match is on: waiting, answered, to confirm. Later stages use Challenge details. */
export function PlayerStatusScreen({ row, onRow }: { row: TeamChallengeRow; onRow: (r: TeamChallengeRow) => void }) {
  const { user } = useSession();
  const { busy, run } = useRun();
  const [ask, setAsk] = useState<Parameters<typeof Confirm>[0]['ask']>(null);
  const [partner, setPick] = useState<Pickable[] | null>(null);
  const them = row.opponent.short;
  const received = row.direction === 'received';
  const pending = row.status === 'pending';
  const ground = groundById(row.groundId);
  const doubles = playerFormatsOf(row.sport).some((f) => f.partner && f.label === row.format);
  const expires = Math.min(row.createdAt + LIFECYCLE.pendingExpiryHours * 3600000, matchStart(row));
  const act = (key: string, p: () => Promise<Done<TeamChallengeRow>>, say?: string) => user && run(key, p, onRow, say);
  const meFirst = received ? row.needsConfirm === 'us' : true;
  const steps: Step[] = [
    { title: received ? `${them} challenged you` : 'Invitation sent', sub: timeOf(row.createdAt), state: 'done' },
    { title: received ? 'You accept or decline' : `${them} accepts or declines`, sub: pending ? `No reply by ${timeOf(expires)}: the invitation expires` : 'Accepted', state: pending ? 'now' : 'done' },
    { title: received ? `${them} confirms the match` : 'You confirm the match', sub: 'Then it moves to Upcoming', state: pending ? 'next' : 'now' },
    { title: 'Play the match', state: 'next' },
    { title: 'Both confirm the result', sub: 'Only then does it count for points', state: 'next' },
  ];
  const head = pending ? (received ? 'Your reply is needed' : `Waiting for ${them}`) : row.needsConfirm === 'us' ? `${them} accepted` : `Waiting for ${them} to confirm`;
  const note = pending ? (received ? 'Accept or decline below' : 'We will notify you both about every change') : row.needsConfirm === 'us' ? 'Confirm to put the match in Upcoming' : 'We will tell you when the match is on';

  return (
    <Page title={`You vs ${them}`} sub={[sportName(row.sport), row.format].filter(Boolean).join(' · ')}>
      <Navy>
        <View style={st.vs}>
          <Side id={user?.id ?? 'me'} name="You" initials={(user?.name ?? 'You').split(/\s+/).map((w) => w[0]).join('').slice(0, 2)} />
          <Heavy size={28} color={ch.neon} accessibilityLabel="versus">
            VS
          </Heavy>
          <Side id={row.opponent.id} name={row.opponent.name} initials={row.opponent.initials} />
        </View>
      </Navy>
      <Rows>
        <Row title={head} sub={note} right={<Pill label={pending ? 'Pending' : 'To confirm'} tone="wait" />} />
        <InfoRow icon="calendar-outline" title={`${shortDate(row.date, true)} · ${fmtTime(row.time)}`} sub="Date and time" />
        <InfoRow icon="location-outline" title={ground.name} sub={`${ground.area}, Kochi`} action="Map" onAction={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${ground.lat},${ground.lng}`)} />
        {!!row.rules && <InfoRow icon="ribbon-outline" title={row.rules} sub="Match rules" />}
        {!!row.message && <InfoRow icon="chatbubble-outline" title={row.message} sub={received ? `Message from ${them}` : 'Your message'} />}
        {doubles && !pending && <InfoRow icon="person-add-outline" title={row.partner?.name ?? 'Add your partner'} sub="Your doubles partner" action={row.partner ? 'Change' : 'Add'} onAction={() => setPick(row.partner ? [{ ...row.partner, initials: '' }] : [])} />}
      </Rows>
      {pending && received && (
        <View style={st.two}>
          <Btn flex kind="grey" label="Decline" disabled={!!busy} onPress={() => act('no', () => answerPlayerChallenge(user!, row.id, false), 'Challenge declined')} />
          <Btn flex label="Accept" busy={busy === 'yes'} onPress={() => act('yes', () => answerPlayerChallenge(user!, row.id, true), 'Challenge accepted')} />
        </View>
      )}
      {row.needsConfirm === 'us' && <Btn label="Confirm match" busy={busy === 'confirm'} onPress={() => act('confirm', () => confirmPlayerMatch(user!, row.id), 'Match confirmed. See it in Upcoming.')} />}
      <Section title="What happens next">
        <Card style={st.steps}>
          {steps.map((x, i) => (
            <View key={x.title} style={st.step}>
              <View style={st.rail}>
                <View style={[st.dot, x.state === 'done' ? st.done : x.state === 'now' ? st.now : st.next]}>{x.state === 'done' && <Ionicons name="checkmark" size={14} color={ch.neon} />}</View>
                {i < steps.length - 1 && <View style={st.line} />}
              </View>
              <View style={st.text}>
                <T size={15} w={x.state === 'next' ? 600 : 800} color={x.state === 'next' ? ch.muted : ch.text}>
                  {x.title}
                </T>
                {!!x.sub && <Muted>{x.sub}</Muted>}
              </View>
            </View>
          ))}
        </Card>
      </Section>
      {pending && !received && <Btn kind="danger" label="Cancel invitation" busy={busy === 'cancel'} onPress={() => setAsk({ title: 'Cancel this invitation?', text: `${row.opponent.name} will be told. You can send a new one any time.`, yes: 'Cancel it', run: () => act('cancel', () => cancelPlayerChallenge(user!, row.id), 'Invitation cancelled') })} />}
      {pending && !received && <DevReply text={`Reply as ${them}, whose phone is not connected yet.`} actions={[{ label: 'Accept', onPress: () => act('dev', () => previewReply(user!, row.id, 'accept')) }, { label: 'Decline', onPress: () => act('dev', () => previewReply(user!, row.id, 'decline')) }]} />}
      {!meFirst && !pending && <DevReply text={`Reply as ${them}, whose phone is not connected yet.`} actions={[{ label: 'Confirm match', onPress: () => act('dev', () => previewReply(user!, row.id, 'confirm')) }]} />}
      <Confirm ask={ask} onClose={() => setAsk(null)} />
      <Sheet
        visible={!!partner}
        onClose={() => setPick(null)}
        title="Your partner"
        footer={
          <Btn
            label="Save partner"
            disabled={!partner?.length}
            onPress={() => {
              const p = partner?.[0];
              setPick(null);
              if (p) act('partner', () => setPartner(row.id, { id: p.id, name: p.name }), 'Partner added');
            }}
          />
        }
      >
        <PeoplePicker value={partner ?? []} onChange={setPick} max={1} sports={[row.sport]} hide={[row.opponent.id]} />
      </Sheet>
      <Btn small kind="text" label="All my challenges" onPress={() => router.push('/challenge/mine')} />
    </Page>
  );
}
const Side = ({ id, name, initials }: { id: string; name: string; initials: string }) => (
  <View style={st.side}>
    <Person id={id} name={name} initials={initials} size={64} />
    <T size={15} w={800} color={ch.white} numberOfLines={1}>
      {name}
    </T>
  </View>
);
const st = StyleSheet.create({
  vs: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, minWidth: 0, alignItems: 'center', gap: 8 },
  two: { flexDirection: 'row', gap: 10 },
  steps: { gap: 0 },
  step: { flexDirection: 'row', gap: 14 },
  rail: { alignItems: 'center' },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: ch.navy },
  now: { backgroundColor: ch.neon, borderWidth: 2, borderColor: ch.navy },
  next: { backgroundColor: ch.white, borderWidth: 2, borderColor: ch.dash },
  line: { flex: 1, width: 2, backgroundColor: ch.border },
  text: { flex: 1, minWidth: 0, paddingBottom: 16, minHeight: 40 },
});
