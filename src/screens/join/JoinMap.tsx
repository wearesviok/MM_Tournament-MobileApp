import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { TileMap, pxPerKm, type Projector } from '@/components/map/TileMap';
import { catalogById } from '@/data/sportsCatalog';
import { CatalogGlyph, T } from '@/screens/onboarding/kit';
import type { JoinTournamentItem, LatLng } from '@/services/tournaments';
import { jt } from '@/theme';
import { km } from './format';

const PIN_W = 40;
const PIN_H = 50;
const CLUSTER = 40;
/** Compact (preview card) sizes. */
const S_PIN_W = 30;
const S_PIN_H = 37;
const S_CLUSTER = 30;

export type MapCluster = { id: string; x: number; y: number; items: JoinTournamentItem[] };

/** Greedy screen-space clustering: pins within `radiusPx` merge (cheap for a few hundred points). */
export function clusterPins(items: JoinTournamentItem[], project: Projector, radiusPx = 40): MapCluster[] {
  const pts = items.map((t) => ({ t, ...project(t.venue) }));
  const used = new Set<number>();
  const out: MapCluster[] = [];
  pts.forEach((p, i) => {
    if (used.has(i)) return;
    const group = [p];
    used.add(i);
    pts.forEach((q, j) => {
      if (!used.has(j) && Math.hypot(p.x - q.x, p.y - q.y) < radiusPx) {
        group.push(q);
        used.add(j);
      }
    });
    const x = group.reduce((s, g) => s + g.x, 0) / group.length;
    const y = group.reduce((s, g) => s + g.y, 0) / group.length;
    out.push({ id: group.map((g) => g.t.id).join('|'), x, y, items: group.map((g) => g.t) });
  });
  return out;
}

/** Teardrop pin: ink with white border + lime sport icon (selected: lime with ink icon). */
const Pin = memo(function Pin({
  item,
  x,
  y,
  selected,
  small,
  onPress,
}: {
  item: JoinTournamentItem;
  x: number;
  y: number;
  selected: boolean;
  small?: boolean;
  onPress?: (t: JoinTournamentItem) => void;
}) {
  const sport = catalogById(item.sport);
  const w = small ? S_PIN_W : PIN_W;
  const h = small ? S_PIN_H : PIN_H;
  return (
    <Pressable
      onPress={() => onPress?.(item)}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${sport?.name ?? item.sport}, ${km(item.distanceKm)}`}
      hitSlop={4}
      style={[styles.pin, { left: x - w / 2, top: y - h, width: w, height: h, zIndex: selected ? 5 : 2 }]}
    >
      <Svg width={w} height={h} viewBox="0 0 40 50" style={StyleSheet.absoluteFill}>
        <Path d="M20 48.5C20 48.5 3 31.5 3 19.5a17 17 0 0 1 34 0C37 31.5 20 48.5 20 48.5Z" fill={selected ? jt.lime : jt.ink} stroke={jt.white} strokeWidth={2.5} />
      </Svg>
      <View style={[styles.pinIcon, small && styles.pinIconSmall]}>{sport && <CatalogGlyph icon={sport.icon} size={small ? 15 : 20} color={selected ? jt.ink : jt.lime} />}</View>
    </Pressable>
  );
});

function ClusterDot({ c, small, onPress }: { c: MapCluster; small?: boolean; onPress?: (c: MapCluster) => void }) {
  const d = small ? S_CLUSTER : CLUSTER;
  return (
    <Pressable
      onPress={() => onPress?.(c)}
      accessibilityRole="button"
      accessibilityLabel={`${c.items.length} tournaments here. Zoom in`}
      style={[styles.cluster, { left: c.x - d / 2, top: c.y - d / 2, width: d, height: d, borderRadius: d / 2, borderWidth: small ? 2.5 : 3 }]}
    >
      <T size={small ? 13 : 17} w={900} color={jt.ink} maxFontSizeMultiplier={1}>
        {c.items.length}
      </T>
    </Pressable>
  );
}

/** You: 16 pt blue dot, 3 pt white border, pulsing halo (static under Reduce Motion). */
function YouDot({ x, y, size = 16 }: { x: number; y: number; size?: number }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    p.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(p);
  }, [p, reduced]);
  const halo = useAnimatedStyle(() => ({ opacity: reduced ? 0.25 : 0.45 * (1 - p.value), transform: [{ scale: reduced ? 1.6 : 1 + p.value * 2.2 }] }));
  return (
    <View pointerEvents="none" style={[styles.you, { left: x - size / 2, top: y - size / 2, width: size, height: size }]} accessibilityLabel="You are here">
      <Animated.View style={[styles.halo, { width: size, height: size, borderRadius: size / 2 }, halo]} />
      <View style={[styles.youDot, { width: size, height: size, borderRadius: size / 2 }]} />
    </View>
  );
}

/**
 * Tournaments on the light map: dashed range circle (7% blue fill + "5 km"
 * label), you-dot, pins and clusters.
 */
export function JoinMap({
  centre,
  zoom,
  width,
  height,
  rangeKm,
  items,
  you,
  selectedId,
  interactive,
  onMove,
  onPinPress,
  onClusterPress,
  onBackgroundPress,
  backgroundLabel,
  compact,
  hideRects,
  attributionAt,
}: {
  centre: LatLng;
  zoom: number;
  width: number;
  height: number;
  rangeKm: number;
  items: JoinTournamentItem[];
  /** Range-circle centre (the user / area). */
  you: LatLng;
  selectedId?: string;
  interactive?: boolean;
  onMove?: (c: LatLng, z: number) => void;
  onPinPress?: (t: JoinTournamentItem) => void;
  onClusterPress?: (c: MapCluster) => void;
  /** Tap on the map itself (preview card → open the full map). */
  onBackgroundPress?: () => void;
  backgroundLabel?: string;
  /** Preview card: 30 pt pins, 12 pt you-dot, 24 px clusters, ring label kept inside. */
  compact?: boolean;
  /** Areas covered by overlays (pill, banner): pins anchored there are not drawn. */
  hideRects?: { x: number; y: number; w: number; h: number }[];
  attributionAt?: 'top' | 'bottom';
}) {
  return (
    <TileMap center={centre} zoom={zoom} width={width} height={height} interactive={interactive} onMove={onMove} attributionAt={attributionAt}>
      {(project) => {
        const me = project(you);
        const r = rangeKm * pxPerKm(you.lat, zoom);
        const hidden = (x: number, y: number) => (hideRects ?? []).some((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
        const clusters = clusterPins(items, project, compact ? 24 : 40).filter((c) => !hidden(c.x, c.y));
        // "5 km" pill on the ring at 45° (top-right), clamped inside the map.
        const LW = 44;
        const LH = 18;
        const lx = Math.min(width - LW - 4, Math.max(4, me.x + r * 0.707 - LW / 2));
        const ly = Math.min(height - LH - 4, Math.max(4, me.y - r * 0.707 - LH / 2));
        return (
          <>
            {onBackgroundPress && <Pressable onPress={onBackgroundPress} accessibilityRole="button" accessibilityLabel={backgroundLabel} style={StyleSheet.absoluteFill} />}
            <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Circle cx={me.x} cy={me.y} r={r} fill={jt.blue7} stroke={jt.blue} strokeWidth={1.5} strokeDasharray="5 5" />
            </Svg>
            <View pointerEvents="none" style={[styles.rangeLabel, { left: lx, top: ly, width: LW, height: LH }]}>
              <T size={11} w={800} color={jt.blue} maxFontSizeMultiplier={1}>
                {rangeKm} km
              </T>
            </View>
            <YouDot x={me.x} y={me.y} size={compact ? 12 : 16} />
            {clusters.map((c) =>
              c.items.length === 1 ? (
                <Pin key={c.id} item={c.items[0]!} x={c.x} y={c.y} selected={c.items[0]!.id === selectedId} small={compact} onPress={onPinPress} />
              ) : (
                <ClusterDot key={c.id} c={c} small={compact} onPress={onClusterPress} />
              ),
            )}
          </>
        );
      }}
    </TileMap>
  );
}

const styles = StyleSheet.create({
  pin: { position: 'absolute', width: PIN_W, height: PIN_H, alignItems: 'center' },
  pinIcon: { marginTop: 9, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  pinIconSmall: { marginTop: 6, width: 16, height: 16 },
  cluster: {
    position: 'absolute',
    width: CLUSTER,
    height: CLUSTER,
    borderRadius: CLUSTER / 2,
    backgroundColor: jt.white,
    borderWidth: 3,
    borderColor: jt.ink,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  you: { position: 'absolute', width: 16, height: 16, zIndex: 1 },
  halo: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: jt.blue },
  youDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: jt.blue, borderWidth: 3, borderColor: jt.white, boxShadow: `0px 1px 4px ${jt.shadow16}` },
  rangeLabel: { position: 'absolute', backgroundColor: jt.white, borderRadius: 9, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 1px 4px ${jt.shadow16}` },
});
