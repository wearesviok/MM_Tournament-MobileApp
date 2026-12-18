import { View } from 'react-native';
import { AthleteFigure } from './AthleteFigure';
import type { Kit } from './kits';
import type { AthleteLook } from './looks';

/** Head and shoulders, centred on the face, for a round picture (the parent clips it). */
export function AthleteBust({ look, kit, size }: { look: AthleteLook; kit: Kit; size: number }) {
  // The top ~115 pt of the 160 × 320 figure.
  const s = size / 115;
  return (
    <View style={{ position: 'absolute', left: size / 2 - 80 * s, top: size / 2 - 62 * s }} pointerEvents="none">
      <AthleteFigure look={look} kit={kit} width={160 * s} animate={false} />
    </View>
  );
}
