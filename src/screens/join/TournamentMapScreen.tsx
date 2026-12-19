import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { zoomForRadius } from '@/components/map/TileMap';
import { PressScale, T } from '@/screens/onboarding/kit';
import { haversineKm, listTournaments, type JoinTournamentItem, type LatLng } from '@/services/tournaments';
import { useOpenTournament } from '@/state/loginGate';
import { useJoin } from '@/state/join';
import { jt } from '@/theme';
import { DATE_PRESETS, nextRange, presetRange } from './format';
import { JoinMap, type MapCluster } from './JoinMap';
import { DateSheet, RangeSheet, select, TournamentRow } from './parts';

const CARD_W = 300;
const GAP = 10;

/** Smoothly tween the camera (JS rAF; short, so cheap). */
function useCamera(initial: { centre: LatLng; zoom: number }) {
  const [cam, setCam] = useState(initial);
  const raf = useRef<number | null>(null);
  const animateTo = useCallback((to: { centre: LatLng; zoom: number }, ms = 380) => {
    if (raf.current) cancelAnimationFrame(raf.current);
    let from: { centre: LatLng; zoom: number } | null = null;
    const t0 = Date.now();
    const step = () => {
      setCam((cur) => {
        from = from ?? cur;
        const k = Math.min(1, (Date.now() - t0) / ms);
        const e = 1 - (1 - k) ** 3;
        return {
          centre: { lat: from.centre.lat + (to.centre.lat - from.centre.lat) * e, lng: from.centre.lng + (to.centre.lng - from.centre.lng) * e },
          zoom: from.zoom + (to.zoom - from.zoom) * e,
        };
      });
      if (Date.now() - t0 < ms) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => (raf.current ? cancelAnimationFrame(raf.current) : undefined), []);
  return { cam, setCam, animateTo };
}

/**
 * Full map: interactive light map with the range circle, pins / clusters and a
 * snapping card carousel kept in sync with the selected pin.
 */
export function TournamentMapScreen() {
  const openTournament = useOpenTournament();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ focus?: string; cluster?: string }>();
  const j = useJoin();
  const [items, setItems] = useState<JoinTournamentItem[] | null>(null);
  const [selected, setSelected] = useState<string | undefined>(params.focus);
  const [sheet, setSheet] = useState<null | 'range' | 'date'>(null);
  const carousel = useRef<FlatList<JoinTournamentItem>>(null);
  const fitZoom = zoomForRadius(j.centre.lat, j.rangeKm, width * 0.38);
  const { cam, setCam, animateTo } = useCamera({ centre: j.centre, zoom: fitZoom });

  const { from, to } = presetRange(j.datePreset);
  useEffect(() => {
    let alive = true;
    listTournaments({ ...j.centre, rangeKm: j.rangeKm, dateFrom: from, dateTo: to, sport: j.sport, q: j.q, filters: j.filters, sort: 'nearest', pageSize: 500 })
      .then((r) => alive && setItems(r.items.filter((t) => !t.venue.approx)))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [j.centre, j.rangeKm, from, to, j.sport, j.q, j.filters, j.version]);

  // Re-fit when the range changes.
  useEffect(() => {
    animateTo({ centre: j.centre, zoom: zoomForRadius(j.centre.lat, j.rangeKm, width * 0.38) });
  }, [j.rangeKm, j.centre, width, animateTo]);

  const list = useMemo(() => items ?? [], [items]);
  const indexOf = (id?: string) => list.findIndex((t) => t.id === id);

  const zoomToCluster = (group: JoinTournamentItem[]) => {
    if (!group.length) return;
    const c = { lat: group.reduce((s, t) => s + t.venue.lat, 0) / group.length, lng: group.reduce((s, t) => s + t.venue.lng, 0) / group.length };
    const spread = Math.max(0.3, ...group.map((t) => haversineKm(c, t.venue)));
    animateTo({ centre: c, zoom: zoomForRadius(c.lat, spread, width * 0.3) });
  };

  // Deep links from the list: focus a pin, or zoom to a cluster.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current || !items) return;
    handled.current = true;
    if (params.cluster) {
      const ids = params.cluster.split(',');
      zoomToCluster(list.filter((t) => ids.includes(t.id)));
    } else if (params.focus) {
      const i = indexOf(params.focus);
      if (i >= 0) setTimeout(() => carousel.current?.scrollToIndex({ index: i, animated: false, viewPosition: 0.5 }), 50);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const focus = (t: JoinTournamentItem, scroll: boolean) => {
    select();
    setSelected(t.id);
    if (scroll) carousel.current?.scrollToIndex({ index: indexOf(t.id), animated: true, viewPosition: 0.5 });
    animateTo({ centre: { lat: t.venue.lat, lng: t.venue.lng }, zoom: Math.max(cam.zoom, 13) });
  };

  const onSnap = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (CARD_W + GAP));
    const t = list[Math.max(0, Math.min(list.length - 1, i))];
    if (t && t.id !== selected) focus(t, false);
  };

  const side = (width - CARD_W) / 2;
  const next = nextRange(j.rangeKm);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <JoinMap
        centre={cam.centre}
        zoom={cam.zoom}
        width={width}
        height={height}
        rangeKm={j.rangeKm}
        items={list}
        you={j.centre}
        selectedId={selected}
        interactive
        onMove={(c, z) => setCam({ centre: c, zoom: z })}
        onPinPress={(t) => focus(t, true)}
        onClusterPress={(c: MapCluster) => zoomToCluster(c.items)}
      />

      <View style={[styles.top, { paddingTop: insets.top }]} pointerEvents="box-none">
        <View style={styles.topRow}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
            <Ionicons name="chevron-back" size={22} color={jt.ink} />
          </Pressable>
          <Pressable onPress={() => setSheet('range')} accessibilityRole="button" accessibilityLabel={`Range ${j.rangeKm} km. Change`} style={styles.chip}>
            <Ionicons name="navigate" size={15} color={jt.lime} />
            <T size={13.5} w={800} color={jt.white}>
              {j.rangeKm} km
            </T>
          </Pressable>
          <Pressable onPress={() => setSheet('date')} accessibilityRole="button" accessibilityLabel="Date. Change" style={styles.chip}>
            <MaterialCommunityIcons name="calendar-month-outline" size={16} color={jt.lime} />
            <T size={13.5} w={800} color={jt.white} numberOfLines={1}>
              {DATE_PRESETS.find((d) => d.id === j.datePreset)!.label}
            </T>
          </Pressable>
        </View>
        {items && (
          <View style={styles.count} pointerEvents="none">
            <T size={12.5} w={800} color={jt.ink}>
              {items.length} tournaments within {j.rangeKm} km
            </T>
          </View>
        )}
      </View>

      <View style={[styles.bottom, { bottom: 26 + insets.bottom }]} pointerEvents="box-none">
        <Pressable onPress={() => animateTo({ centre: j.centre, zoom: fitZoom })} accessibilityRole="button" accessibilityLabel="Recentre on your location" style={styles.recentre}>
          <MaterialCommunityIcons name="crosshairs-gps" size={22} color={jt.blue} />
        </Pressable>
        {items && items.length === 0 ? (
          <PressScale scale={0.98} onPress={() => next && j.setRange(next)} accessibilityRole="button" wrapStyle={styles.emptyWrap} style={styles.empty}>
            <T size={15} w={900} color={jt.ink}>
              Nothing in this range.
            </T>
            {next && (
              <T size={13.5} w={700} color={jt.blue}>
                Try {next} km ›
              </T>
            )}
          </PressScale>
        ) : (
          <FlatList
            ref={carousel}
            data={list}
            keyExtractor={(t) => t.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_W + GAP}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: side, gap: GAP, paddingVertical: 14 }}
            getItemLayout={(_, i) => ({ length: CARD_W, offset: side + (CARD_W + GAP) * i, index: i })}
            onMomentumScrollEnd={onSnap}
            onScrollEndDrag={onSnap}
            renderItem={({ item }) => (
              <TournamentRow t={item} selected={item.id === selected} onPress={(t) => openTournament(t.id)} style={styles.card} />
            )}
          />
        )}
      </View>

      <RangeSheet
        visible={sheet === 'range'}
        value={j.rangeKm}
        place={j.area}
        onPick={(r) => {
          j.setRange(r);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <DateSheet
        visible={sheet === 'date'}
        value={j.datePreset}
        onPick={(p) => {
          j.setDate(p);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.mapBg },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: jt.white, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 4px 12px ${jt.shadow16}` },
  chip: { height: 42, borderRadius: 21, backgroundColor: jt.ink, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, flexShrink: 1 },
  count: {
    alignSelf: 'flex-start',
    marginTop: 10,
    height: 30,
    borderRadius: 15,
    backgroundColor: jt.white,
    paddingHorizontal: 12,
    justifyContent: 'center',
    boxShadow: `0px 4px 12px ${jt.shadow16}`,
  },
  bottom: { position: 'absolute', left: 0, right: 0 },
  recentre: {
    alignSelf: 'flex-end',
    marginRight: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: jt.white,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 6px 16px ${jt.shadow16}`,
  },
  card: { width: CARD_W, boxShadow: `0px 10px 26px ${jt.shadow16}`, borderRadius: 24 },
  emptyWrap: { marginHorizontal: 20, marginTop: 14 },
  empty: { backgroundColor: jt.white, borderRadius: 24, padding: 18, gap: 6, boxShadow: `0px 10px 26px ${jt.shadow16}` },
});
