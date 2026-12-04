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
const CLUSTER_PX = 34;

export type MapCluster = { id: string; x: number; y: number; items: JoinTournamentItem[] };

/** Greedy screen-space clustering: pins within 34 pt merge (cheap for a few hundred points). */
export function clusterPins(items: JoinTournamentItem[], project: Projector): MapCluster[] {
  const pts = items.map((t) => ({ t, ...project(t.venue) }));
  const used = new Set<number>();
  const out: MapCluster[] = [];
  pts.forEach((p, i) => {
    if (used.has(i)) return;
    const group = [p];
    used.add(i);
    pts.forEach((q, j) => {
      if (!used.has(j) && Math.hypot(p.x - q.x, p.y - q.y) < CLUSTER_PX) {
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
const Pin = memo(function Pin({ item, x, y, selected, onPress }: { item: JoinTournamentItem; x: number; y: number; selected: boolean; onPress?: (t: JoinTournamentItem) => void }) {
  const sport = catalogById(item.sport);
  return (
    <Pressable
      onPress={() => onPress?.(item)}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${sport?.name ?? item.sport}, ${km(item.distanceKm)}`}
      hitSlop={4}
      style={[styles.pin, { left: x - PIN_W / 2, top: y - PIN_H, zIndex: selected ? 5 : 2 }]}
    >
      <Svg width={PIN_W} height={PIN_H} viewBox="0 0 40 50" style={StyleSheet.absoluteFill}>
        <Path d="M20 48.5C20 48.5 3 31.5 3 19.5a17 17 0 0 1 34 0C37 31.5 20 48.5 20 48.5Z" fill={selected ? jt.lime : jt.ink} stroke={jt.white} strokeWidth={2.5} />
      </Svg>
      <View style={styles.pinIcon}>{sport && <CatalogGlyph icon={sport.icon} size={20} color={selected ? jt.ink : jt.lime} />}</View>
    </Pressable>
  );
});

function ClusterDot({ c, onPress }: { c: MapCluster; onPress?: (c: MapCluster) => void }) {
  return (
    <Pressable
      onPress={() => onPress?.(c)}
      accessibilityRole="button"
      accessibilityLabel={`${c.items.length} tournaments here. Zoom in`}
      style={[styles.cluster, { left: c.x - CLUSTER / 2, top: c.y - CLUSTER / 2 }]}
    >
      <T size={17} w={900} color={jt.ink} maxFontSizeMultiplier={1}>
        {c.items.length}
      </T>
    </Pressable>
  );
}

/** You: 16 pt blue dot, 3 pt white border, pulsing halo (static under Reduce Motion). */
function YouDot({ x, y }: { x: number; y: number }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    p.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(p);
  }, [p, reduced]);
  const halo = useAnimatedStyle(() => ({ opacity: reduced ? 0.25 : 0.45 * (1 - p.value), transform: [{ scale: reduced ? 1.6 : 1 + p.value * 2.2 }] }));
  return (
    <View pointerEvents="none" style={[styles.you, { left: x - 8, top: y - 8 }]} accessibilityLabel="You are here">
      <Animated.View style={[styles.halo, halo]} />
      <View style={styles.youDot} />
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
}) {
  return (
    <TileMap center={centre} zoom={zoom} width={width} height={height} interactive={interactive} onMove={onMove}>
      {(project) => {
        const me = project(you);
        const r = rangeKm * pxPerKm(you.lat, zoom);
        const clusters = clusterPins(items, project);
        const lx = me.x + r * 0.707;
        const ly = me.y - r * 0.707;
        return (
          <>
            {onBackgroundPress && <Pressable onPress={onBackgroundPress} accessibilityRole="button" accessibilityLabel={backgroundLabel} style={StyleSheet.absoluteFill} />}
            <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Circle cx={me.x} cy={me.y} r={r} fill={jt.blue7} stroke={jt.blue} strokeWidth={1.5} strokeDasharray="5 5" />
            </Svg>
            <View pointerEvents="none" style={[styles.rangeLabel, { left: lx - 4, top: ly - 22 }]}>
              <T size={11} w={800} color={jt.blue} maxFontSizeMultiplier={1}>
                {rangeKm} km
              </T>
            </View>
            <YouDot x={me.x} y={me.y} />
            {clusters.map((c) =>
              c.items.length === 1 ? (
                <Pin key={c.id} item={c.items[0]!} x={c.x} y={c.y} selected={c.items[0]!.id === selectedId} onPress={onPinPress} />
              ) : (
                <ClusterDot key={c.id} c={c} onPress={onClusterPress} />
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
  you: { position: 'absolute', width: 16, height: 16, zIndex: 4 },
  halo: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: jt.blue },
  youDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: jt.blue, borderWidth: 3, borderColor: jt.white, boxShadow: `0px 1px 4px ${jt.shadow16}` },
  rangeLabel: { position: 'absolute', backgroundColor: jt.white80, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
});
