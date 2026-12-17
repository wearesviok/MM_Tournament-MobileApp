import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { POP } from '@/account/pop';
import { ac } from '@/theme';

/**
 * A player with no background, standing in front of the navy circle: head and shoulders rise above it, and the body is
 * cut along its lower edge. `whole`: the whole body, with nothing cut off. `size` is the circle. `children` is a square, `size * POP` wide, that fills the shape.
 */
export function PopOut({ size, children, whole, disc = true }: { whole?: boolean; size: number; children: ReactNode; /** False when the circle is drawn by the caller. */ disc?: boolean }) {
  const tall = size * POP;
  const hole = size * 0.49;
  return (
    <View style={{ width: size, height: tall }}>
      {disc ? (
        <View style={[st.disc, { width: size, height: size, borderRadius: size / 2 }]}>
          <View style={{ width: hole, height: hole, borderRadius: hole / 2, backgroundColor: ac.white }} />
        </View>
      ) : null}
      <View style={[st.clip, whole ? st.open : { borderBottomLeftRadius: size / 2, borderBottomRightRadius: size / 2 }]}>
        <View style={{ position: 'absolute', top: 0, left: (size - tall) / 2, width: tall, height: tall }}>{children}</View>
      </View>
    </View>
  );
}
const st = StyleSheet.create({
  disc: { position: 'absolute', left: 0, bottom: 0, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  open: { overflow: 'visible' },
});
