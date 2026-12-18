import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { openFormat } from '@/config/challengeFormats';
import { T } from '@/screens/onboarding/kit';
import { myPart, openState, slotsLeft, takenOf, type OpenChallenge, type OpenListRow } from '@/services/openChallenges';
import { groundById } from '@/services/teamChallenges';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { shortDate } from './TeamChallengeList';
import { Bar, Btn, Level, Verified, type Icon } from './ui';

export const formatName = (c: Pick<OpenChallenge, 'sport' | 'format'>) => `${sportName(c.sport)} · ${openFormat(c.sport, c.format)?.label ?? ''}`;
export const whenOf = (c: Pick<OpenChallenge, 'date' | 'time'>) => `${shortDate(c.date, true)} · ${fmtTime(c.time)}`;
export const stamp = (ts: number) => {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${shortDate(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, true)} at ${fmtTime(`${p(d.getHours())}:${p(d.getMinutes())}`)}`;
};
export const people = (c: Pick<OpenChallenge, 'mode'>, n: number) => (c.mode === 'team' ? `team${n === 1 ? '' : 's'}` : `player${n === 1 ? '' : 's'}`);
const PART = { organizer: 'Manage', joined: 'Joined', requested: 'Requested', rejected: 'View', withdrawn: 'View', removed: 'View', none: '' } as const;

const Info = ({ icon, text, color }: { icon: Icon; text: string; color: string }) => (
  <View style={st.info}>
    <Ionicons name={icon} size={16} color={color} />
    <T size={14} w={500} color={color} numberOfLines={1} style={st.flex}>
      {text}
    </T>
  </View>
);
/** One open challenge. Featured ones are navy. The button joins, or opens the page when joining needs a look first. */
export function OpenCard({ c, meId, onJoin, busy }: { c: OpenListRow; meId?: string; onJoin: (c: OpenChallenge) => void; busy?: boolean }) {
  const dark = !!c.featured;
  const fg = dark ? ch.white : ch.text;
  const mu = dark ? ch.mutedOnNavy : ch.muted;
  const g = groundById(c.groundId);
  const part = myPart(c, meId);
  const st8 = openState(c);
  const left = slotsLeft(c);
  const open = () => router.push({ pathname: '/challenge/open/[id]', params: { id: c.id } });
  const label = part !== 'none' ? PART[part] : st8 === 'full' ? 'Full' : c.approval ? 'Request to join' : 'Join';
  return (
    <View style={[st.card, dark && st.dark]}>
      <View style={st.row}>
        <T size={12} w={800} color={dark ? ch.neon : ch.muted} em={0.06} upper numberOfLines={1} style={st.flex}>
          {formatName(c)}
        </T>
        <Level level={c.skill} dark={dark} />
      </View>
      <Heavy size={20} color={fg} accessibilityRole="header">
        {c.title}
      </Heavy>
      <View style={st.row}>
        <T size={14} w={600} color={fg} numberOfLines={1} style={st.shrink}>
          By {c.organizer.name}
        </T>
        {c.organizer.verified && !dark && <Verified size={15} />}
      </View>
      <Info color={mu} icon="calendar-outline" text={whenOf(c)} />
      <Info color={mu} icon="location-outline" text={`${g.name}, ${g.area}${c.distanceKm !== undefined ? ` · ${c.distanceKm.toFixed(1)} km` : ''}`} />
      <View style={st.row}>
        <T size={13} w={700} color={fg} style={st.flex}>
          {takenOf(c)} of {c.max} {people(c, c.max)}
        </T>
        <T size={13} w={700} color={mu}>
          {left === 0 ? 'No slots left' : `${left} slot${left === 1 ? '' : 's'} left`}
        </T>
      </View>
      <Bar pct={(takenOf(c) / c.max) * 100} h={8} light={!dark} label={`${takenOf(c)} of ${c.max} places taken`} />
      <View style={st.btns}>
        <Btn small flex kind="grey" label="Details" onPress={open} a11y={`Details: ${c.title}`} />
        <Btn small flex kind={dark ? 'lime' : 'navy'} label={label} busy={busy} disabled={part === 'none' && st8 === 'full'} onPress={() => (part === 'none' ? onJoin(c) : open())} a11y={`${label}: ${c.title}`} />
      </View>
    </View>
  );
}
export const Seats = ({ c }: { c: OpenChallenge }) => {
  const left = slotsLeft(c);
  const s = openState(c);
  return (
    <>
      <View style={st.row}>
        <Heavy size={24} color={ch.white} style={st.flex}>
          {takenOf(c)} of {c.max} taken
        </Heavy>
        <T size={14} w={700} color={ch.white}>
          {left === 0 ? 'Full' : `${left} slot${left === 1 ? '' : 's'} left`}
        </T>
      </View>
      <Bar pct={(takenOf(c) / c.max) * 100} label={`${takenOf(c)} of ${c.max} places taken`} />
      <T size={13} w={500} color={ch.mutedOnNavy}>
        {s === 'cancelled' ? 'The organizer cancelled this challenge' : s === 'played' ? 'This challenge has been played' : s === 'closed' ? 'Registration is closed' : `Registration open until ${stamp(c.deadline)}`}
      </T>
    </>
  );
};
const st = StyleSheet.create({
  card: { gap: 8, padding: 16, borderRadius: 16, backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border },
  dark: { backgroundColor: ch.navy, borderColor: ch.navy },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  btns: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
