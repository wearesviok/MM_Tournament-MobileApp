import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { initials } from '@/account/lists';
import { AthleteBust } from '@/components/athlete/AthleteBust';
import { initialsColorOn } from '@/config/squad';
import { AT } from '@/screens/account/AccountText';
import type { MockUser } from '@/state/session';
import { useMyAthlete } from '@/state/athlete';
import { ac } from '@/theme';

/** The picture My Account shows until the player picks one, 600 × 636. */
const PLAYER = require('../../../assets/images/account-player.webp');
/** Its head and shoulders: this square (in its own pixels) fills the circle. */
const FACE = { x: 138, y: -14, size: 270 };
const of = (px: number) => `${(px / FACE.size) * 100}%` as const;

/**
 * The signed-in player's small round picture, the same one everywhere (My Account, page headers, the bottom bar,
 * their own face in a team): their photo or drawn avatar, the initials they picked, their athlete character, else the default player.
 */
export function MyAvatar({ user, size, ring = { width: 2, color: ac.navy }, style }: { user: Pick<MockUser, 'name' | 'photo' | 'avatar'>; size: number; ring?: { width: number; color: string } | null; style?: StyleProp<ViewStyle> }) {
  const [bad, setBad] = useState<string | null>(null);
  const athlete = useMyAthlete();
  const letters = user.avatar?.kind === 'initials' ? user.avatar.color : null;
  const photo = user.photo && user.photo !== bad ? user.photo : null;
  return (
    <View
      style={[st.box, { width: size, height: size, borderRadius: size / 2, backgroundColor: letters ?? ac.navy }, ring && { borderWidth: ring.width, borderColor: ring.color }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {letters ? (
        <AT size={Math.round(size * 0.34)} w={800} color={initialsColorOn(letters)} maxFontSizeMultiplier={1}>
          {initials(user.name)}
        </AT>
      ) : photo ? (
        <Image source={{ uri: photo }} style={user.avatar?.kind === 'cutout' ? (user.avatar.whole ? st.whole : st.cut) : StyleSheet.absoluteFill} contentFit="cover" accessible={false} onError={() => setBad(photo)} />
      ) : athlete.picked ? (
        <AthleteBust look={athlete.look} kit={athlete.kit} size={size - 2 * (ring?.width ?? 0)} />
      ) : (
        <Image source={PLAYER} style={st.player} contentFit="fill" accessible={false} />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  player: { position: 'absolute', left: of(-FACE.x), top: of(-FACE.y), width: of(600), height: of(636) },
  // A little headroom for a player without a background.
  cut: { position: 'absolute', bottom: 0, left: '4%', width: '92%', height: '92%' },
  // The whole body, with whatever is held, inside the circle.
  whole: { position: 'absolute', top: '10%', left: '11%', width: '78%', height: '78%' },
});
