import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { initials } from '@/account/lists';
import { initialsColorOn } from '@/config/squad';
import type { MockUser } from '@/state/session';
import { ac } from '@/theme';
import { AT } from './AccountText';

/** The player's small round picture: photo or drawn avatar, else initials on their colour (lime until they pick one). */
export function MyAvatar({ user, size }: { user: MockUser; size: number }) {
  const [bad, setBad] = useState<string | null>(null);
  const bg = user.avatar?.kind === 'initials' ? user.avatar.color : ac.lime;
  return (
    <View style={[st.box, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {user.photo && user.photo !== bad ? (
        <Image source={{ uri: user.photo }} style={user.avatar?.kind === 'cutout' ? (user.avatar.whole ? st.whole : st.cut) : StyleSheet.absoluteFill} contentFit="cover" accessible={false} onError={() => setBad(user.photo ?? null)} />
      ) : (
        <AT size={Math.round(size * 0.34)} w={800} color={initialsColorOn(bg)} maxFontSizeMultiplier={1.2}>
          {initials(user.name)}
        </AT>
      )}
    </View>
  );
}
const st = StyleSheet.create({
  box: { borderWidth: 2, borderColor: ac.navy, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // A little headroom for a player without a background.
  cut: { position: 'absolute', bottom: 0, left: '4%', width: '92%', height: '92%' },
  // The whole body, with whatever is held, inside the circle.
  whole: { position: 'absolute', top: '10%', left: '11%', width: '78%', height: '78%' },
});
