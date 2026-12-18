import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { UserBadge, type BadgeUser } from '@/components/ui/UserBadge';
import { T } from '@/screens/onboarding/kit';
import { inkOn, useBadge } from '@/services/badges';
import { LETTER } from '@/services/teamDetails';
import { teamIdFor } from '@/services/teamChallenges';
import { withAccount } from '@/state/accountGate';
import { useSession } from '@/state/session';
import { ch, fontFamily } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { Chevron, PAD, Row, Rows, Sheet } from './ui';

/** Parts shared by the Team, Player, Open and Fitness detail pages. */

/** People with an MM ID have a page; clubs and older sample people do not. */
export const hasPage = (id: string) => /^MM-\d+$/.test(id);
export const openPerson = (id: string) => withAccount('squad', () => router.push({ pathname: '/squad/player/[id]', params: { id } }));
export const openTeam = (id: string) => withAccount('sendChallenge', () => router.push({ pathname: '/challenge/team/[id]', params: { id } }));
/** A squad's team page when it is ranked, else its squad page. */
export function openSquadTeam(s: { id: string; name: string; sport: string }) {
  const id = teamIdFor(s.name, s.sport);
  if (id) openTeam(id);
  else withAccount('squad', () => router.push({ pathname: '/squad/[id]', params: { id: s.id } }));
}

const SHIELD = 'M50 3 L95 17 V58 C95 88 74 106 50 117 C26 106 5 88 5 58 V17 Z';
/** A team's badge: a shield in its own colour or with its logo (people are always circles). */
export function Shield({ id, initials, size, edge = ch.white }: { id: string; initials?: string; size: number; edge?: string }) {
  const b = useBadge(id);
  const fill = b.logo ? ch.white : (b.color ?? ch.crestOnNavy);
  return (
    <View style={[st.shield, { width: size, height: size * 1.2 }]} accessible={false}>
      <Svg width={size} height={size * 1.2} viewBox="0 0 100 120" style={StyleSheet.absoluteFill}>
        <Path d={SHIELD} fill={fill} stroke={edge} strokeWidth={4} strokeLinejoin="round" />
      </Svg>
      {b.logo ? (
        <Image source={{ uri: b.logo }} style={{ width: size * 0.6, height: size * 0.6 }} contentFit="contain" accessible={false} />
      ) : initials ? (
        <T size={Math.round(size * 0.27)} w={800} color={inkOn(fill, ch.white, ch.navy)} maxFontSizeMultiplier={1} style={st.shieldText}>
          {initials.slice(0, 3)}
        </T>
      ) : null}
    </View>
  );
}

export type Someone = BadgeUser;
/** One person's round picture. */
export function Face({ p, size, ring }: { p: Someone; size: number; ring?: { width: number; color: string } }) {
  const { user } = useSession();
  return user && user.id === p.id ? <MyAvatar user={user} size={size} ring={ring ?? null} /> : <UserBadge user={p} size={size} ring={ring} />;
}
/** Overlapping faces and "+9"; tapping shows everyone by name. */
export function Faces({ list, label, onPress }: { list: Someone[]; label: string; onPress: () => void }) {
  const show = list.length > 6 ? 5 : list.length;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.card, st.faces, pressed && st.pressed]}>
      <View style={st.stack}>
        {list.slice(0, show).map((p, i) => (
          <View key={p.id} style={[st.face, i > 0 && st.over]}>
            <Face p={p} size={42} />
          </View>
        ))}
        {list.length > show && (
          <View style={[st.face, st.over, st.more]}>
            <T size={13} w={800} color={ch.text} maxFontSizeMultiplier={1.1}>
              +{list.length - show}
            </T>
          </View>
        )}
      </View>
      <Chevron />
    </Pressable>
  );
}
/** Everyone by name; a person with a page opens it. `aside`: a button beside someone (Remove). */
export function PeopleSheet({ visible, onClose, title, list, sub, aside, footer }: { visible: boolean; onClose: () => void; title: string; list: Someone[]; sub?: (p: Someone) => string | undefined; aside?: (p: Someone) => ReactNode; footer?: ReactNode }) {
  const { user } = useSession();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} footer={footer}>
      <Rows>
        {list.map((p) => {
          const me = p.id === user?.id;
          const go = !me && hasPage(p.id);
          return (
            <Row
              key={p.id}
              left={<Face p={p} size={42} />}
              title={me ? 'You' : p.name}
              sub={sub?.(p)}
              right={go && !aside?.(p) ? <Chevron /> : undefined}
              aside={aside?.(p)}
              onPress={go ? () => (onClose(), openPerson(p.id)) : undefined}
            />
          );
        })}
      </Rows>
    </Sheet>
  );
}

const TONE = { won: [ch.wonBg, ch.wonFg], lost: [ch.lostBg, ch.lostFg], draw: [ch.drawBg, ch.drawFg] } as const;
const WORD = { won: 'won', lost: 'lost', draw: 'drawn' } as const;
type Outcome = keyof typeof TONE;
export const Letter = ({ o, size = 34 }: { o: Outcome; size?: number }) => (
  <View style={[st.letter, { width: size, height: size, borderRadius: size / 2, backgroundColor: TONE[o][0] }]}>
    <T size={14} w={800} color={TONE[o][1]} maxFontSizeMultiplier={1.1}>
      {LETTER[o]}
    </T>
  </View>
);
/** W W L W D, latest first; tapping shows the matches. */
export function Form({ list, onPress }: { list: { id: string; outcome: Outcome }[]; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Latest first: ${list.map((x) => WORD[x.outcome]).join(', ')}. Show the matches`} style={({ pressed }) => [st.card, st.faces, pressed && st.pressed]}>
      <View style={st.letters}>
        {list.map((x) => (
          <Letter key={x.id} o={x.outcome} />
        ))}
      </View>
      <Chevron />
    </Pressable>
  );
}

/** Three big numbers side by side. */
export function Numbers({ items, dark }: { items: { label: string; value: string | number; lime?: boolean }[]; dark?: boolean }) {
  return (
    <View style={st.numbers}>
      {items.map((x) => (
        <View key={x.label} style={st.number} accessible accessibilityLabel={`${x.label}: ${x.value}`}>
          <Heavy size={30} color={x.lime ? ch.lime : dark ? ch.white : ch.text} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15}>
            {x.value}
          </Heavy>
          <T size={13} w={600} color={dark ? ch.mutedOnNavy : ch.muted} maxFontSizeMultiplier={1.2}>
            {x.label}
          </T>
        </View>
      ))}
    </View>
  );
}

const R = 80;
const ROUND = 2 * Math.PI * R;
/** "53% done" in a lime ring, on navy. */
export function ProgressRing({ pct }: { pct: number }) {
  const p = Math.min(100, Math.max(0, pct));
  return (
    <View style={st.ring} accessible accessibilityRole="progressbar" accessibilityLabel={`${Math.floor(p)} percent done`} accessibilityValue={{ min: 0, max: 100, now: Math.floor(p) }}>
      <Svg width={180} height={180} viewBox="0 0 180 180" style={StyleSheet.absoluteFill}>
        <Circle cx={90} cy={90} r={R} stroke={ch.white12} strokeWidth={15} fill="none" />
        {p > 0 && <Circle cx={90} cy={90} r={R} stroke={ch.lime} strokeWidth={15} fill="none" strokeLinecap="round" strokeDasharray={[(ROUND * p) / 100, ROUND]} transform="rotate(-90 90 90)" />}
      </Svg>
      <Heavy size={40} color={ch.white} maxFontSizeMultiplier={1.1}>
        {Math.floor(p)}%
      </Heavy>
      <T size={14} w={600} color={ch.mutedOnNavy} maxFontSizeMultiplier={1.1}>
        done
      </T>
    </View>
  );
}

/** The page's main button, always in reach at the bottom (it takes the dock's place). */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.bottom, { bottom: Math.max(insets.bottom, 18) }]} pointerEvents="box-none">
      {children}
    </View>
  );
}
/** Room the page leaves under its content for BottomBar. */
export const BOTTOM_SPACE = 112;

const st = StyleSheet.create({
  shield: { alignItems: 'center', justifyContent: 'center' },
  shieldText: { fontFamily: fontFamily.bodyHeavy, marginTop: -4 },
  card: { backgroundColor: ch.card, borderRadius: 16, borderWidth: 1, borderColor: ch.border },
  pressed: { opacity: 0.7 },
  faces: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 14, minHeight: 64 },
  stack: { flex: 1, flexDirection: 'row' },
  face: { borderRadius: 24, borderWidth: 3, borderColor: ch.white, backgroundColor: ch.white },
  over: { marginLeft: -12 },
  more: { width: 48, height: 48, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  letters: { flex: 1, flexDirection: 'row', gap: 8 },
  letter: { alignItems: 'center', justifyContent: 'center' },
  numbers: { flexDirection: 'row', alignSelf: 'stretch' },
  number: { flex: 1, alignItems: 'center', gap: 1 },
  ring: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  bottom: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
