import { useRef, type ComponentRef, type Ref } from 'react';
import { Image, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { clampCrop, cropSize, type Crop } from '@/account/crop';
import { useT } from '@/i18n';
import { ac } from '@/theme';
import { POP, PopOut } from './PopOut';

type Touch = { x: number; y: number; gap: number; n: number };
const read = (e: GestureResponderEvent): Touch => {
  const t = e.nativeEvent.touches;
  const [a, b] = [t[0] ?? e.nativeEvent, t[1]];
  return b
    ? { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, gap: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY), n: 2 }
    : { x: a.pageX, y: a.pageY, gap: 0, n: 1 };
};

/** Round crop, or (`cut`) the player standing out of the navy circle: drag to move, pinch to zoom. `shot` is the full square behind the circle, which becomes the photo. */
export function CropBox({ uri, w, h, box, crop, onCrop, shot, off, cut }: { cut: boolean; uri: string; w: number; h: number; box: number; crop: Crop; onCrop: (c: Crop) => void; shot: Ref<ComponentRef<typeof View>>; off: boolean }) {
  const { dict } = useT();
  const P = dict.account.photo;
  const last = useRef<Touch | null>(null);
  const size = cropSize(crop, w, h, box);
  const move = (e: GestureResponderEvent) => {
    const now = read(e);
    const was = last.current;
    last.current = now;
    // A finger was added or lifted: start again from here, so the picture never jumps.
    if (!was || was.n !== now.n) return;
    onCrop(clampCrop({ zoom: crop.zoom * (was.gap && now.gap ? now.gap / was.gap : 1), x: crop.x + now.x - was.x, y: crop.y + now.y - was.y }, w, h, box, cut));
  };
  const zoomBy = (k: number) => onCrop(clampCrop({ ...crop, zoom: crop.zoom * k }, w, h, box, cut));
  const square = (
    <View ref={shot} collapsable={false} style={[st.square, { width: box, height: box }]} pointerEvents="none">
      {/* The plain image: the picture-maker can read it on every Android phone. */}
      <Image source={{ uri }} style={{ position: 'absolute', ...size, left: (box - size.width) / 2 + crop.x, top: (box - size.height) / 2 + crop.y }} />
    </View>
  );
  return (
    <View
      style={[st.stage, cut ? null : [st.round, { width: box, height: box, borderRadius: box / 2 }]]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={P.cropA11y}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => zoomBy(e.nativeEvent.actionName === 'increment' ? 1.2 : 1 / 1.2)}
      onStartShouldSetResponder={() => !off}
      onMoveShouldSetResponder={() => !off}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        last.current = read(e);
      }}
      onResponderMove={move}
      onResponderRelease={() => {
        last.current = null;
      }}
    >
      {cut ? <PopOut size={box / POP}>{square}</PopOut> : square}
      {cut ? null : <View style={[StyleSheet.absoluteFill, st.ring, { borderRadius: box / 2 }]} pointerEvents="none" />}
    </View>
  );
}

const st = StyleSheet.create({
  stage: { alignSelf: 'center', userSelect: 'none' },
  round: { overflow: 'hidden', backgroundColor: ac.lime },
  square: { overflow: 'hidden' },
  ring: { borderWidth: 3, borderColor: ac.navy },
});
