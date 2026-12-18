import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PLAYER_CHALLENGE_SPORTS, playerFormatsOf } from '@/config/challengeFormats';
import { T } from '@/screens/onboarding/kit';
import { ymdOf } from '@/services/challengeBrowse';
import { squadMessages } from '@/services/squads';
import { MESSAGE_MAX, sendPlayerChallenge, type PlayerTarget } from '@/services/playerChallenges';
import { autoGround, groundsAt, type TeamChallengeRow } from '@/services/teamChallenges';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { DateField } from './DateField';
import { fmtTime, suggestSlots } from './logic';
import { sportName } from './parts';
import { Btn, ChipRow, Choice, Field, InfoRow, Input, Muted, Person, Radio, Rows, Sheet, useRun, Verified, Wrap } from './ui';

export const TIMES = ['06:00', '07:00', '08:00', '16:00', '17:00', '18:00', '19:00', '20:00'];
export type Target = PlayerTarget & { verified?: boolean; detail?: string; sport?: string };

/**
 * Challenge one player: sport, format, when, venue, rules and a message, prefilled so it can be sent in one tap.
 * Opens from the player list, a player's profile, a sport's list and Challenge again.
 */
export function PlayerChallengeSheet({ target, onClose, onSent }: { target: Target | null; onClose: () => void; onSent: (row: TeamChallengeRow) => void }) {
  const [shown, setShown] = useState<Target | null>(target);
  // Remounts the form for each player, and keeps it while the sheet slides away.
  const [n, setN] = useState(0);
  if (target && target !== shown) {
    setShown(target);
    setN((x) => x + 1);
  }
  return shown ? <Form key={n} target={shown} visible={!!target} onClose={onClose} onSent={onSent} /> : null;
}

function Form({ target, visible, onClose, onSent }: { target: Target; visible: boolean; onClose: () => void; onSent: (row: TeamChallengeRow) => void }) {
  const { user } = useSession();
  const { centre } = useJoin();
  const { busy, run, denied } = useRun({ inline: true });
  const first = target.name.split(/\s+/)[0]!;
  const start = target.sport && PLAYER_CHALLENGE_SPORTS.includes(target.sport) ? target.sport : PLAYER_CHALLENGE_SPORTS[0]!;
  const [sport, setSport] = useState(start);
  const [format, setFormat] = useState(playerFormatsOf(start)[0]!.id);
  const slots = useMemo(() => suggestSlots(), []);
  const [slot, setSlot] = useState(0);
  const [own, setOwn] = useState<{ date: string; time: string } | null>(null);
  const when = own ?? slots[slot]!;
  const grounds = useMemo(() => groundsAt(sport, when.date, when.time, centre), [sport, when.date, when.time, centre]);
  const [picked, setPicked] = useState<string | null>(null);
  const [venues, setVenues] = useState(false);
  const [message, setMessage] = useState('');
  const ground = grounds.find((g) => g.id === picked && g.free) ?? autoGround(grounds);
  const f = playerFormatsOf(sport).find((x) => x.id === format)!;
  const [bounds] = useState(() => ({ min: ymdOf(new Date()), max: ymdOf(new Date(Date.now() + 90 * 86400000)) }));
  useEffect(() => {
    if (!visible) setVenues(false); // eslint-disable-line react-hooks/set-state-in-effect -- closed sheet starts folded next time
  }, [visible]);

  const send = () => {
    if (!user || !ground) return;
    const sendIt = async () => {
      const done = await sendPlayerChallenge(user, { opponent: { id: target.id, name: target.name, initials: target.initials }, sport, format, date: when.date, time: when.time, groundId: ground.id, message });
      // What you wrote is in Messages too. A player who takes no messages from you still gets it with the challenge.
      if (done.ok && message.trim()) await squadMessages.toPlayer(target.id, message.trim()).catch(() => {});
      return done;
    };
    run('send', sendIt, onSent, `Challenge sent to ${first}`);
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={`Challenge ${first}`} denied={denied} footer={<Btn label={`Send challenge to ${first}`} icon="paper-plane-outline" onPress={send} busy={busy === 'send'} disabled={!ground} />}>
      <View style={st.who}>
        <Person id={target.id} name={target.name} initials={target.initials} size={56} />
        <View style={st.flex}>
          <View style={st.name}>
            <T size={18} w={800} color={ch.text} numberOfLines={1} style={st.shrink}>
              {target.name}
            </T>
            {target.verified && <Verified size={18} />}
          </View>
          {!!target.detail && <Muted>{target.detail}</Muted>}
        </View>
      </View>
      <Field label="Sport">
        <ChipRow>
          {PLAYER_CHALLENGE_SPORTS.map((x) => (
            <Choice
              key={x}
              label={sportName(x)}
              on={x === sport}
              onPress={() => {
                setSport(x);
                setFormat(playerFormatsOf(x)[0]!.id);
                setPicked(null);
              }}
            />
          ))}
        </ChipRow>
      </Field>
      <Field label="Match format">
        <Wrap>
          {playerFormatsOf(sport).map((x) => (
            <Choice key={x.id} label={x.label} on={x.id === format} onPress={() => setFormat(x.id)} />
          ))}
        </Wrap>
        {f.partner && <Muted>You each add a partner after {first} accepts.</Muted>}
      </Field>
      <Field label="When">
        <ChipRow>
          {slots.map((x, i) => (
            <Choice key={x.date} sub={x.suggested ? 'Suggested' : 'Also possible'} label={x.label} on={!own && i === slot} onPress={() => (setOwn(null), setSlot(i))} />
          ))}
          <Choice sub="Your pick" label="Date and time" on={!!own} onPress={() => setOwn(own ?? { date: when.date, time: when.time })} />
        </ChipRow>
        {own && (
          <>
            <DateField label="Date" value={own.date} min={bounds.min} max={bounds.max} onChange={(date) => setOwn({ ...own, date })} />
            <ChipRow>
              {TIMES.map((x) => (
                <Choice key={x} label={fmtTime(x)} on={x === own.time} onPress={() => setOwn({ ...own, time: x })} />
              ))}
            </ChipRow>
          </>
        )}
      </Field>
      <Field label="Venue" error={ground ? undefined : 'Every venue is booked then. Choose another time.'}>
        <Rows>
          {ground && !venues && <InfoRow icon="location-outline" title={ground.name} sub={`${ground.kind} · ${ground.area} · free at ${fmtTime(when.time)}`} action="Change" onAction={() => setVenues(true)} />}
          {venues && grounds.map((g) => <Radio key={g.id} title={g.name} sub={`${g.kind} · ${g.area}${g.distanceKm !== undefined ? ` · ${g.distanceKm.toFixed(1)} km` : ''} · ${g.free ? 'free' : 'booked'}`} on={g.id === ground?.id} disabled={!g.free} onPress={() => (setPicked(g.id), setVenues(false))} />)}
        </Rows>
      </Field>
      <Field label="Match rules">
        <Rows>
          <InfoRow icon="ribbon-outline" title={f.rules} sub="You both confirm the score" />
        </Rows>
      </Field>
      <Field label="Message (optional)">
        <Input value={message} onChangeText={setMessage} placeholder={`Say something to ${first}`} maxLength={MESSAGE_MAX} multiline accessibilityLabel={`Message to ${first}, optional`} />
      </Field>
    </Sheet>
  );
}
const st = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
});
