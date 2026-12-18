import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { T } from '@/screens/onboarding/kit';
import type { TeamChallengeRow } from '@/services/teamChallenges';
import { ch } from '@/theme/colors';

export const isReceived = (r: TeamChallengeRow) => r.status === 'pending' && r.direction === 'received';

/** Card title; Pending titles carry the direction: "{Team} challenged you" / "You challenged {Team}". */
export function titleOf(r: TeamChallengeRow) {
  if (r.title) return r.title;
  if (isReceived(r)) return `${r.opponent.name} challenged you`;
  return r.status === 'pending' ? `You challenged ${r.opponent.name}` : `vs ${r.opponent.name}`;
}

/** Pending direction: received = arrow in (↙, yellow), sent by you = arrow out (↗, orange). */
const IN = 'M17 7L7 17M7 9v8h8';
const OUT = 'M7 17L17 7M9 7h8v8';

export function DirArrow({ received, size = 13 }: { received: boolean; size?: number }) {
  const color = received ? ch.wordReply : ch.wordWaiting;
  return (
    <View role="img" accessibilityLabel={received ? 'Received' : 'Sent by you'} style={styles.arrow}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d={received ? IN : OUT} stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** "[arrow] Reply needed · {rest}" / "[arrow] Waiting · {rest}" on one line (`rest` starts with " · "). `short`: "Reply". */
export function DirLine({ received, rest, short, style }: { received: boolean; rest: string; short?: boolean; style?: StyleProp<ViewStyle> }) {
  const color = received ? ch.wordReply : ch.wordWaiting;
  return (
    <View style={[styles.line, style]}>
      <DirArrow received={received} />
      <T size={13} w={500} color={ch.muted} numberOfLines={1} style={styles.text}>
        <T size={13} w={800} color={color}>
          {received ? (short ? 'Reply' : 'Reply needed') : 'Waiting'}
        </T>
        {rest}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  // 3 px before the word; nudged 1 px down (≈ vertical-align −2 px against the text baseline).
  arrow: { marginRight: 3, marginTop: 1 },
  text: { flexShrink: 1 },
});
