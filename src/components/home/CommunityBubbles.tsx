import Ionicons from '@expo/vector-icons/Ionicons';
import { useId, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PageDots } from '@/components/ui/PageDots';
import { PressableScale } from '@/components/ui/Pressable';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { SportIcon } from '@/components/ui/SportIcon';
import { Text } from '@/components/ui/Text';
import type { Group, Sport } from '@/data/types';
import { useT } from '@/i18n';
import { colors } from '@/theme';

/** Canvas height of the bubble cluster at a 393 pt screen (scales with width). */
const BASE_W = 393;
const CANVAS_H = 330;
/** Two pages: the cluster is exactly two screens wide (two swipes at most). */
const PAGES = 2;

type Look = 'navy' | 'lime' | 'glow';
/**
 * Organic slots, biggest first: centre x in screens (0–2), centre y (0–1) and
 * the look. Navy, lime and glowing-navy bubbles alternate so neither colour
 * clusters; the biggest (centre of page 1) is a glowing navy, not the only lime.
 */
const SLOTS: { x: number; y: number; look: Look }[] = [
  { x: 0.55, y: 0.52, look: 'glow' },
  { x: 0.22, y: 0.28, look: 'navy' },
  { x: 0.86, y: 0.27, look: 'lime' },
  { x: 0.2, y: 0.76, look: 'lime' },
  { x: 0.87, y: 0.77, look: 'navy' },
  { x: 1.22, y: 0.3, look: 'lime' },
  { x: 1.25, y: 0.75, look: 'glow' },
  { x: 1.55, y: 0.5, look: 'lime' },
  { x: 1.83, y: 0.29, look: 'navy' },
  { x: 1.85, y: 0.76, look: 'lime' },
];
const R_MAX = 80;
const R_MIN = 44;

export type SportCommunity = { sport: Sport; members: number; groups: Group[] };

/** Groups → one entry per sport (members summed), biggest first. */
export function bySport(groups: Group[]): SportCommunity[] {
  const m = new Map<Sport, SportCommunity>();
  for (const g of groups) {
    const e = m.get(g.sport) ?? { sport: g.sport, members: 0, groups: [] };
    e.members += g.members;
    e.groups.push(g);
    m.set(g.sport, e);
  }
  return [...m.values()].sort((a, b) => b.members - a.members).slice(0, SLOTS.length);
}

const fmt = (n: number) => n.toLocaleString('en-IN');

function Bubble({ c, r, look, label, onPress }: { c: SportCommunity; r: number; look: Look; label: string; onPress: () => void }) {
  const { t } = useT();
  const gid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const onLime = look === 'lime';
  const size = r * 2;
  const big = r >= 66;
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.95}
      accessibilityRole="button"
      accessibilityLabel={t('home.bubbleA11y', { sport: label, n: fmt(c.members), k: c.groups.length })}
      style={[styles.bubble, { width: size, height: size, borderRadius: r }, onLime ? styles.limeShadow : look === 'glow' ? styles.glow : styles.navyShadow]}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`b${gid}`} x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={onLime ? colors.limeBright : colors.bubbleNavyTop} />
            <Stop offset="1" stopColor={onLime ? colors.lime : colors.bubbleNavy} />
          </LinearGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r - 1} fill={`url(#b${gid})`} stroke={look === 'glow' ? colors.lime : 'none'} strokeWidth={look === 'glow' ? 2 : 0} />
      </Svg>
      <SportIcon sport={c.sport} size={big ? 34 : Math.round(r * 0.46)} color={onLime ? 'bubbleNavy' : 'onBlue'} />
      <Text
        variant="v2Section"
        color={onLime ? 'bubbleNavy' : 'onBlue'}
        numberOfLines={1}
        style={[styles.name, { fontSize: big ? 20 : Math.max(12, Math.round(r * 0.27)) }]}
        maxFontSizeMultiplier={1}
      >
        {label}
      </Text>
      <View style={styles.count}>
        <Ionicons name="people-outline" size={big ? 16 : 12} color={onLime ? colors.bubbleNavy : colors.lime} />
        <Text
          variant="v2Section"
          color={onLime ? 'bubbleNavy' : 'lime'}
          numberOfLines={1}
          style={{ fontSize: big ? 20 : Math.max(12, Math.round(r * 0.27)) }}
          maxFontSizeMultiplier={1}
        >
          {fmt(c.members)}
        </Text>
      </View>
    </PressableScale>
  );
}

/**
 * "Find your sports community" as a scattered bubble cluster (owner reference,
 * Dec 2026): one bubble per sport sized by its members, Deep Navy / Neon Lime /
 * glowing-navy looks mixed evenly, on plain white with faint flowing curves.
 * Two screens wide (two swipes); tapping a bubble opens a sheet listing that
 * sport's communities with Join / View group.
 */
export function CommunityBubbles({
  groups,
  loading,
  width,
  pad,
  onOpen,
  onJoin,
}: {
  groups: Group[];
  loading: boolean;
  width: number;
  pad: number;
  onOpen: (id: string) => void;
  onJoin: (id: string) => void;
}) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const listRef = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<SportCommunity | null>(null);
  const list = useMemo(() => bySport(groups), [groups]);

  const k = width / BASE_W;
  const h = Math.round(CANVAS_H * k);
  const canvasW = width * PAGES;
  const maxM = list[0]?.members ?? 1;
  const minM = list.at(-1)?.members ?? 1;
  // Radius by area (sqrt of members), between R_MIN and R_MAX, scaled to the screen.
  const radius = (m: number) => {
    const span = Math.sqrt(maxM) - Math.sqrt(minM) || 1;
    return Math.round((R_MIN + ((Math.sqrt(m) - Math.sqrt(minM)) / span) * (R_MAX - R_MIN)) * k);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / width);
    if (p !== page) setPage(Math.max(0, Math.min(PAGES - 1, p)));
  };

  if (loading) {
    return (
      <SkeletonGroup style={[styles.skel, { height: h }]}>
        <Skeleton width={150 * k} height={150 * k} r={75 * k} />
        <Skeleton width={100 * k} height={100 * k} r={50 * k} />
        <Skeleton width={90 * k} height={90 * k} r={45 * k} />
      </SkeletonGroup>
    );
  }

  return (
    <View>
      <ScrollView
        ref={listRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={{ marginHorizontal: -pad }}
        contentContainerStyle={styles.pages}
      >
        {/* Two real page panels so paging snaps cleanly; each bubble sits on its own page (it may overhang the seam). */}
        {Array.from({ length: PAGES }, (_, pg) => (
          <View key={pg} style={{ width, height: h }}>
            {pg === 0 && (
              // Faint flowing navy + lime curves behind the bubbles, drawn once across both pages.
              <Svg width={canvasW} height={h} style={styles.curves} pointerEvents="none">
                <Path
                  d={`M0,${h * 0.78} C${width * 0.4},${h * 0.5} ${width * 0.7},${h * 1.0} ${width * 1.1},${h * 0.62} S${width * 1.7},${h * 0.2} ${canvasW},${h * 0.42}`}
                  stroke={colors.bubbleCurve}
                  strokeWidth={22}
                  fill="none"
                  strokeLinecap="round"
                />
                <Path
                  d={`M0,${h * 0.86} C${width * 0.5},${h * 0.62} ${width * 0.8},${h * 1.02} ${width * 1.2},${h * 0.7} S${width * 1.8},${h * 0.3} ${canvasW},${h * 0.5}`}
                  stroke={colors.limeSoft}
                  strokeWidth={2}
                  fill="none"
                  strokeLinecap="round"
                />
              </Svg>
            )}
            {list.map((c, i) => {
              const slot = SLOTS[i]!;
              if (Math.floor(slot.x) !== pg) return null;
              const r = radius(c.members);
              return (
                <View key={c.sport} style={[styles.slot, { left: (slot.x - pg) * width - r, top: slot.y * h - r }]}>
                  <Bubble c={c} r={r} look={slot.look} label={t(`sports.${c.sport}`)} onPress={() => setOpen(c)} />
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
      {/* Dots in normal flow under the cluster: never over a bubble. */}
      <PageDots
        count={PAGES}
        active={page}
        onSelect={(i) => {
          setPage(i);
          listRef.current?.scrollTo({ x: i * width, animated: !reduced });
        }}
      />

      <BottomSheet visible={!!open} onClose={() => setOpen(null)} title={open ? t('home.sportCommunities', { sport: t(`sports.${open.sport}`) }) : undefined}>
        {open?.groups.map((g) => {
          const canJoin = !g.isMember && g.membership === 'open';
          return (
            <View key={g.id} style={styles.row}>
              <PressableScale
                onPress={() => {
                  setOpen(null);
                  onOpen(g.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${g.name}. ${g.area}. ${t('home.membersN', { n: fmt(g.members) })}`}
                style={styles.rowMain}
              >
                <View style={styles.rowIcon}>
                  <SportIcon sport={g.sport} size={20} color="lime" />
                </View>
                <View style={styles.rowText}>
                  <Text variant="v2BodyBold" color="ink" numberOfLines={1}>
                    {g.name}
                  </Text>
                  <Text variant="v2Body" color="muted" numberOfLines={1} style={styles.rowSub}>
                    {g.area} · {t('home.membersN', { n: fmt(g.members) })}
                    {g.nextSession ? ` · ${t('home.nextWhen', { when: g.nextSession.when })}` : ''}
                  </Text>
                </View>
              </PressableScale>
              <PressableScale
                onPress={() => {
                  setOpen(null);
                  if (canJoin) onJoin(g.id);
                  else onOpen(g.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${canJoin ? t('home.joinGroup') : t('home.viewGroup')}: ${g.name}`}
                style={[styles.rowCta, canJoin ? styles.rowJoin : styles.rowView]}
              >
                <Text variant="v2BodyBold" color="blue" numberOfLines={1} style={styles.rowCtaText}>
                  {canJoin ? t('home.joinGroup') : t('home.viewGroup')}
                </Text>
              </PressableScale>
            </View>
          );
        })}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  pages: { flexDirection: 'row' },
  curves: { position: 'absolute', left: 0, top: 0 },
  slot: { position: 'absolute' },
  bubble: { alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  navyShadow: { boxShadow: `0px 8px 18px ${colors.blueFaint}` },
  limeShadow: { boxShadow: `0px 8px 18px ${colors.limeShadowSoft}` },
  glow: { boxShadow: `0px 0px 20px ${colors.limeSoft}, 0px 10px 22px ${colors.blueFaint}` },
  name: { marginTop: 4, lineHeight: undefined },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  skel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bubbleNavy, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowSub: { fontSize: 13, marginTop: 1 },
  rowCta: { height: 40, borderRadius: 20, paddingHorizontal: 14, justifyContent: 'center' },
  rowJoin: { backgroundColor: colors.lime },
  rowView: { borderWidth: 1.5, borderColor: colors.blue },
  rowCtaText: { fontSize: 14 },
});
