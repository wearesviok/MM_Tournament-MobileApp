import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { openFormat } from '@/config/challengeFormats';
import { T } from '@/screens/onboarding/kit';
import { myPart, openState, slotsLeft, takenOf, type OpenChallenge, type OpenListRow } from '@/services/openChallenges';
import { groundById } from '@/services/teamChallenges';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { shortDate } from './TeamChallengeList';
import { Bar, Btn, type Icon } from './ui';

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
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Details: ${c.title}, ${formatName(c)}, by ${c.organizer.name}, ${whenOf(c)}`} style={({ pressed }) => [st.tap, pressed && st.pressed]}>
        <View style={st.row}>
          <T size={12} w={800} color={dark ? ch.neon : ch.muted} em={0.06} upper numberOfLines={1} style={st.flex}>
            {formatName(c)}
          </T>
          <Ionicons name="chevron-forward" size={18} color={mu} />
        </View>
        <Heavy size={20} color={fg}>
          {c.title}
        </Heavy>
        <T size={14} w={600} color={fg} numberOfLines={1}>
          By {c.organizer.name}
        </T>
        <Info color={mu} icon="calendar-outline" text={whenOf(c)} />
        <Info color={mu} icon="location-outline" text={`${g?.name ?? 'Ground to be confirmed'}${c.distanceKm !== undefined ? ` · ${c.distanceKm.toFixed(1)} km` : ''}`} />
      </Pressable>
      <View style={st.foot}>
        <T size={14} w={800} color={fg} style={st.flex}>
          {left === 0 ? 'No slots left' : `${left} slot${left === 1 ? '' : 's'} left`}
        </T>
        <Btn small kind={dark ? 'lime' : 'navy'} label={label} busy={busy} disabled={part === 'none' && st8 === 'full'} onPress={() => (part === 'none' ? onJoin(c) : open())} a11y={`${label}: ${c.title}`} />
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
        <Heavy size={26} color={ch.white} style={st.flex}>
          {s === 'cancelled' ? 'Cancelled' : s === 'played' ? 'Played' : s === 'closed' ? 'Registration closed' : left === 0 ? 'Full' : `${left} slot${left === 1 ? '' : 's'} left`}
        </Heavy>
        <T size={14} w={700} color={ch.mutedOnNavy}>
          {takenOf(c)} of {c.max}
        </T>
      </View>
      <Bar pct={(takenOf(c) / c.max) * 100} label={`${takenOf(c)} of ${c.max} places taken`} />
    </>
  );
};
const st = StyleSheet.create({
  card: { gap: 8, padding: 16, borderRadius: 16, backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border },
  dark: { backgroundColor: ch.navy, borderColor: ch.navy },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  tap: { gap: 7 },
  pressed: { opacity: 0.7 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
});
