import { useRef, type ComponentRef, type Ref } from 'react';
import { Image, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { BACKDROP_HEX, frameOf, sizeAt, type Backdrop, type Place, type Shape, type Size } from '@/account/photoEdit';
import { POP } from '@/account/pop';
import { ac } from '@/theme';

type RNView = ComponentRef<typeof View>;
export type Shot = Size & { uri: string; place: Place; back: Backdrop; body: boolean };

/**
 * The photo in its square, cut to the chosen shape. The same drawing makes the big preview, the small live one and the
 * saved picture (`shot` is the whole square). `whole`: show all of the square, for the Crop step.
 */
export function PhotoShape({ box, shot, shape, whole, squareRef, onBad }: { box: number; shot: Shot; shape: Shape; whole?: boolean; squareRef?: Ref<RNView>; onBad?: () => void }) {
  const { uri, place, back, body } = shot;
  const f = whole ? { w: 1, top: 0, bottom: 0, pop: false } : frameOf(shape, back, body);
  const size = sizeAt(place.zoom, shot);
  const w = f.w * box;
  const disc = box / POP;
  const round = shape === 'circle' && !whole;
  return (
    <View style={{ width: box, height: box }} pointerEvents="none">
      {f.pop ? (
        <View style={[st.disc, { width: disc, height: disc, left: (box - disc) / 2, borderRadius: disc / 2 }]}>
          <View style={[st.hole, { width: disc * 0.49, height: disc * 0.49, borderRadius: disc }]} />
        </View>
      ) : null}
      <View
        style={[
          st.clip,
          { left: (box - w) / 2, width: w, borderTopLeftRadius: f.top * w, borderTopRightRadius: f.top * w, borderBottomLeftRadius: f.bottom * w, borderBottomRightRadius: f.bottom * w },
          back === 'clear' && !f.pop ? st.tint : null,
        ]}
      >
        <View ref={squareRef} collapsable={false} style={[st.square, { left: (w - box) / 2, width: box, height: box, backgroundColor: BACKDROP_HEX[back] ?? 'transparent' }]}>
          {/* The plain image: the picture-maker can read it on every Android phone. */}
          <Image
            source={{ uri }}
            onError={onBad}
            style={{
              position: 'absolute',
              width: size.w * box,
              height: size.h * box,
              left: (0.5 + place.x - size.w / 2) * box,
              top: (0.5 + place.y - size.h / 2) * box,
              transform: [{ rotate: `${place.turn}deg` }],
            }}
          />
        </View>
      </View>
      {round && !f.pop ? <View style={[StyleSheet.absoluteFill, { borderRadius: box / 2, borderWidth: Math.max(2, box * 0.03), borderColor: ac.navy }]} /> : null}
    </View>
  );
}

type Touch = { x: number; y: number; gap: number; angle: number; n: number };
const read = (e: GestureResponderEvent): Touch => {
  const t = e.nativeEvent.touches;
  const [a, b] = [t[0] ?? e.nativeEvent, t[1]];
  return b
    ? { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, gap: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY), angle: (Math.atan2(b.pageY - a.pageY, b.pageX - a.pageX) * 180) / Math.PI, n: 2 }
    : { x: a.pageX, y: a.pageY, gap: 0, angle: 0, n: 1 };
};

/** Touches on the photo: one finger moves it; two zoom and turn it. Nothing turns until the fingers clearly twist. */
export function usePhotoTouch(box: number, off: boolean, onMove: (d: { x: number; y: number; zoom: number; turn: number }) => void) {
  const last = useRef<Touch | null>(null);
  const twist = useRef({ sum: 0, on: false });
  const stop = () => {
    last.current = null;
    twist.current = { sum: 0, on: false };
  };
  return {
    onStartShouldSetResponder: () => !off,
    onMoveShouldSetResponder: () => !off,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      last.current = read(e);
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const now = read(e);
      const was = last.current;
      last.current = now;
      // A finger was added or lifted: start again from here, so the picture never jumps.
      if (off || !was || was.n !== now.n) return;
      const d = ((now.angle - was.angle + 540) % 360) - 180;
      const turning = now.n === 2 ? d : 0;
      twist.current.sum += turning;
      if (Math.abs(twist.current.sum) > 8) twist.current.on = true;
      onMove({ x: (now.x - was.x) / box, y: (now.y - was.y) / box, zoom: was.gap && now.gap ? now.gap / was.gap : 1, turn: twist.current.on ? turning : 0 });
    },
    onResponderRelease: stop,
    onResponderTerminate: stop,
  };
}

/** The Crop step: a frame you pull smaller by its corner. Letting go fills the square with what was inside it. */
export function CropFrame({ box, shape, scale, onScale, onDone, label }: { box: number; shape: Shape; scale: number; onScale: (s: number) => void; onDone: (s: number) => void; label: string }) {
  const from = useRef({ x: 0, y: 0, s: 1 });
  const now = useRef(1);
  const h = box * scale;
  const w = h * (shape === 'portrait' ? 0.8 : 1);
  const shade = box;
  const step = (s: number) => onDone(Math.min(1, Math.max(0.4, s)));
  return (
    <>
      <View style={[StyleSheet.absoluteFill, st.hide]} pointerEvents="none">
        <View
          style={{
            position: 'absolute',
            left: (box - w) / 2 - shade,
            top: (box - h) / 2 - shade,
            width: w + shade * 2,
            height: h + shade * 2,
            borderWidth: shade,
            borderColor: 'rgba(11,22,51,0.55)',
            borderRadius: shape === 'circle' ? h / 2 + shade : shade,
          }}
        />
        <View style={[st.frame, { left: (box - w) / 2, top: (box - h) / 2, width: w, height: h, borderRadius: shape === 'circle' ? h / 2 : 0 }]} />
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'decrement' && step(0.85)}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          from.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, s: scale };
          now.current = scale;
        }}
        onResponderMove={(e) => {
          const d = (e.nativeEvent.pageX - from.current.x + e.nativeEvent.pageY - from.current.y) / box;
          now.current = Math.min(1, Math.max(0.4, from.current.s + d));
          onScale(now.current);
        }}
        onResponderRelease={() => onDone(now.current)}
        onResponderTerminate={() => onDone(1)}
        style={[st.corner, { left: (box + w) / 2 - 30, top: (box + h) / 2 - 30 }]}
      >
        <View style={st.cornerMark} />
      </View>
    </>
  );
}

const st = StyleSheet.create({
  disc: { position: 'absolute', bottom: 0, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  hole: { backgroundColor: ac.white },
  clip: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  tint: { backgroundColor: ac.tint },
  square: { position: 'absolute', top: 0, overflow: 'hidden' },
  hide: { overflow: 'hidden' },
  frame: { position: 'absolute', borderWidth: 2, borderColor: ac.lime },
  corner: { position: 'absolute', width: 48, height: 48, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  cornerMark: { width: 26, height: 26, borderRadius: 13, backgroundColor: ac.lime, borderWidth: 3, borderColor: ac.navy },
});
