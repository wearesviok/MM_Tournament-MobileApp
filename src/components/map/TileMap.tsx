import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import type { LatLng } from '@/services/tournaments';
import { jt } from '@/theme';

/**
 * Lightweight slippy map: Web-Mercator raster tiles (Esri Light Gray Canvas —
 * muted greys, pale water, no POIs; no API key in the design phase) with overlays projected on top. Works the
 * same on iOS, Android and web. Phase 2 can swap this file for react-native-maps
 * (+ the same overlay math) without touching the screens.
 */

const TILE = 256;
const MIN_Z = 7;
const MAX_Z = 16; // Light Gray Canvas detail ends at 16
const world = (z: number) => TILE * 2 ** z;

export const lngToX = (lng: number, z: number) => ((lng + 180) / 360) * world(z);
export function latToY(lat: number, z: number) {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * world(z);
}
export const xToLng = (x: number, z: number) => (x / world(z)) * 360 - 180;
export function yToLat(y: number, z: number) {
  const n = Math.PI - (2 * Math.PI * y) / world(z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/** Zoom at which `km` spans `px` screen points at latitude `lat`. */
export function zoomForRadius(lat: number, km: number, px: number) {
  const z = Math.log2((156543.03392 * Math.cos((lat * Math.PI) / 180) * px) / (km * 1000));
  return Math.max(MIN_Z, Math.min(MAX_Z, z));
}
/** Screen points per km at this latitude / zoom. */
export const pxPerKm = (lat: number, z: number) => 1000 / (156543.03392 * Math.cos((lat * Math.PI) / 180) / 2 ** z);

export type Projector = (p: LatLng) => { x: number; y: number };

export function makeProjector(center: LatLng, zoom: number, width: number, height: number): Projector {
  const cx = lngToX(center.lng, zoom);
  const cy = latToY(center.lat, zoom);
  return (p) => ({ x: lngToX(p.lng, zoom) - cx + width / 2, y: latToY(p.lat, zoom) - cy + height / 2 });
}

export function TileMap({
  center,
  zoom,
  width,
  height,
  interactive,
  onMove,
  children,
  attribution = true,
  attributionAt = 'bottom',
}: {
  center: LatLng;
  zoom: number;
  width: number;
  height: number;
  /** Pan + pinch (full map). Off for the preview card. */
  interactive?: boolean;
  onMove?: (center: LatLng, zoom: number) => void;
  /** Overlays, given the projector for the current view. */
  children?: (project: Projector) => ReactNode;
  /** Hide only on tiny thumbnails (the full map and preview card always show it). */
  attribution?: boolean;
  /** Move the credit line to the top-right when something covers the bottom. */
  attributionAt?: 'top' | 'bottom';
}) {
  const zi = Math.max(MIN_Z, Math.min(MAX_Z, Math.floor(zoom)));
  const scale = 2 ** (zoom - zi);
  const cx = lngToX(center.lng, zi);
  const cy = latToY(center.lat, zi);
  const left = cx - width / (2 * scale);
  const top = cy - height / (2 * scale);
  const tx0 = Math.floor(left / TILE);
  const ty0 = Math.floor(top / TILE);
  const tx1 = Math.floor((left + width / scale) / TILE);
  const ty1 = Math.floor((top + height / scale) / TILE);
  const size = TILE * scale;
  const tiles: { key: string; uri: string; x: number; y: number }[] = [];
  const n = 2 ** zi;
  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      if (ty < 0 || ty >= n) continue;
      const wx = ((tx % n) + n) % n;
      tiles.push({
        key: `${zi}/${tx}/${ty}`,
        uri: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${zi}/${ty}/${wx}`,
        x: (tx * TILE - left) * scale,
        y: (ty * TILE - top) * scale,
      });
    }
  }
  const project = makeProjector(center, zoom, width, height);

  // Gesture start state. Callbacks run on the JS thread (small overlay map, no heavy work).
  const sLat = useSharedValue(center.lat);
  const sLng = useSharedValue(center.lng);
  const sZoom = useSharedValue(zoom);
  const begin = () => {
    sLat.set(center.lat);
    sLng.set(center.lng);
    sZoom.set(zoom);
  };
  const panTo = (dx: number, dy: number, s: number) => {
    const z = Math.max(MIN_Z, Math.min(MAX_Z, sZoom.get() + Math.log2(s)));
    const x = lngToX(sLng.get(), z) - dx;
    const y = latToY(sLat.get(), z) - dy;
    onMove?.({ lat: yToLat(y, z), lng: xToLng(x, z) }, z);
  };
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(4)
    .onStart(begin)
    .onUpdate((e) => panTo(e.translationX, e.translationY, 1));
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart(begin)
    .onUpdate((e) => panTo(0, 0, e.scale));

  const body = (
    <View style={[styles.root, { width, height }]} accessibilityIgnoresInvertColors>
      {tiles.map((t) => (
        <Image
          key={t.key}
          source={{ uri: t.uri }}
          style={{ position: 'absolute', left: t.x, top: t.y, width: size + 0.5, height: size + 0.5 }}
          cachePolicy="memory-disk"
          transition={0}
          accessible={false}
        />
      ))}
      {children?.(project)}
      {attribution && (
        <View style={[styles.attr, attributionAt === 'top' ? styles.attrTop : styles.attrBottom]} pointerEvents="none">
          <Text style={styles.attrText}>Esri, HERE, Garmin, © OpenStreetMap</Text>
        </View>
      )}
    </View>
  );

  if (!interactive) return body;
  return <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>{body}</GestureDetector>;
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', backgroundColor: jt.mapBg },
  attr: { position: 'absolute', right: 6, backgroundColor: jt.white70, borderRadius: 4, paddingHorizontal: 4 },
  attrTop: { top: 4 },
  attrBottom: { bottom: 4 },
  attrText: { fontSize: 9, color: jt.mute },
});
