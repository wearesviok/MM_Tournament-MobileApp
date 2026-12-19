import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { memo, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import type { Area } from '@/data/types';
import { catalogById } from '@/data/sportsCatalog';
import { CatalogGlyph, PressScale, T } from '@/screens/onboarding/kit';
import { spotsLeft, type JoinTournamentItem, type Level, type QuickFilters, type SortKey } from '@/services/tournaments';
import { jt } from '@/theme';
import { away, closesIn, DATE_PRESETS, dateSpan, dayLabel, FEES, feeUnitLabel, inr, presetRangeLabel, RANGES, teamSize, time12, type DatePreset } from './format';

export const select = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

/** Lime fee pill: "₹500/player". */
export function FeePill({ fee, unit, height = 32, size = 13.5, prefix }: { fee: number; unit: string; height?: number; size?: number; prefix?: string }) {
  return (
    <View style={[styles.fee, { height, borderRadius: height / 2, paddingHorizontal: height > 36 ? 16 : 12 }]}>
      <T size={size} w={900} color={jt.ink} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {prefix ? `${prefix} ` : ''}
        {inr(fee)}
        <T size={size * 0.78} w={700} color={jt.ink} style={styles.unit}>
          /{unit}
        </T>
      </T>
    </View>
  );
}

/** Deep pill, lime text: "✓ Registered" (list) / "✓ You're registered" (featured). */
export function RegisteredPill({ big }: { big?: boolean }) {
  const h = big ? 44 : 32;
  return (
    <View style={[styles.fee, { height: h, borderRadius: h / 2, paddingHorizontal: big ? 16 : 12, backgroundColor: jt.deep }]}>
      <T size={big ? 15 : 13} w={900} color={jt.lime} numberOfLines={1}>
        {big ? "✓ You're registered" : '✓ Registered'}
      </T>
    </View>
  );
}

/** Slots mini bar + "{n} spots left" ("Filling fast · {n} left" in red at ≤2). */
export function SlotsMini({ t, unitWord = 'spots' }: { t: JoinTournamentItem; unitWord?: string }) {
  const left = spotsLeft(t);
  const fast = left <= 2;
  return (
    <View style={styles.slots}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(t.slotsFilled / t.slotsTotal) * 100}%`, backgroundColor: fast ? jt.dangerBar : jt.blue }]} />
      </View>
      <T size={11.5} w={700} color={fast ? jt.danger : jt.mute} numberOfLines={1}>
        {fast ? `Filling fast · ${left} left` : `${left} ${unitWord} left`}
      </T>
    </View>
  );
}

/** White list card: sport square, name, date/venue, fee pill + slots. */
export const TournamentRow = memo(function TournamentRow({
  t,
  onPress,
  style,
  selected,
  registered,
}: {
  t: JoinTournamentItem;
  onPress: (t: JoinTournamentItem) => void;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
  /** The signed-in player is already in: blue outline + "✓ Registered". */
  registered?: boolean;
}) {
  const sport = catalogById(t.sport);
  return (
    <PressScale
      scale={0.98}
      onPress={() => onPress(t)}
      accessibilityRole="button"
      accessibilityLabel={`${registered ? 'Registered. ' : ''}${t.name}. ${dayLabel(t.startDate)}, ${time12(t.startTime)}. ${t.venue.name}${away(t)}. ${inr(t.fee)} per ${feeUnitLabel(t.feeUnit)}. ${t.opensOn ? `Registration opens ${dayLabel(t.opensOn)}` : `${spotsLeft(t)} spots left`}`}
      wrapStyle={style}
      style={[styles.row, (selected || registered) && styles.rowSelected]}
    >
      <View style={styles.rowIcon}>{sport && <CatalogGlyph icon={sport.icon} size={28} color={jt.ink} />}</View>
      <View style={styles.flex}>
        <T size={16} w={900} color={jt.ink} numberOfLines={2} lh={20}>
          {t.name}
        </T>
        <T size={12.5} color={jt.mute} numberOfLines={1} style={styles.mt4}>
          {dayLabel(t.startDate)} · {time12(t.startTime)}
        </T>
        <T size={12.5} color={jt.mute} numberOfLines={1}>
          {t.venue.name}
          {away(t)}
        </T>
        <View style={styles.rowBottom}>
          {registered ? <RegisteredPill /> : <FeePill fee={t.fee} unit={feeUnitLabel(t.feeUnit)} />}
          {t.opensOn ? (
            <T size={12} w={800} color={jt.blue} numberOfLines={1}>
              Opens {dayLabel(t.opensOn).replace(/^\S+ /, '')}
            </T>
          ) : (
            <SlotsMini t={t} />
          )}
        </View>
      </View>
    </PressScale>
  );
});

/** Blue featured card. */
export function FeaturedCard({ t, onPress, registered, width }: { t: JoinTournamentItem; onPress: (t: JoinTournamentItem) => void; registered?: boolean; width?: number }) {
  const sport = catalogById(t.sport);
  const left = spotsLeft(t);
  return (
    <PressScale
      scale={0.98}
      onPress={() => onPress(t)}
      accessibilityRole="button"
      accessibilityLabel={`Featured: ${t.name}. ${dateSpan(t)}. Prize pool ${inr(t.prizePool)}. ${left} spots left`}
      wrapStyle={width ? { width } : styles.featWrap}
      style={styles.feat}
    >
      <View style={styles.featRing} pointerEvents="none" />
      <View style={styles.featBadge}>{sport && <CatalogGlyph icon={sport.icon} size={30} color={jt.deep} />}</View>
      <View style={styles.tags}>
        <View style={[styles.tag, styles.tagFixed, { backgroundColor: jt.lime }]}>
          <T size={11} w={800} color={jt.ink} upper>
            {sport?.name ?? t.sport}
          </T>
        </View>
        <View style={[styles.tag, { backgroundColor: jt.white14 }]}>
          <T size={11} w={800} color={jt.white} upper numberOfLines={1}>
            {t.format}
          </T>
        </View>
      </View>
      <T size={24} w={900} color={jt.white} numberOfLines={2} lh={27} style={styles.featName}>
        {t.name}
      </T>
      <View style={styles.meta}>
        <MaterialCommunityIcons name="calendar-blank-outline" size={15} color={jt.lime} />
        <T size={13} color={jt.white80} numberOfLines={1} style={styles.flex}>
          {dateSpan(t)} · {time12(t.startTime)}
        </T>
      </View>
      <View style={styles.meta}>
        <MaterialCommunityIcons name="map-marker-outline" size={15} color={jt.lime} />
        <T size={13} color={jt.white80} numberOfLines={1} style={styles.flex}>
          {t.venue.name}, {t.venue.area}
          {away(t)}
        </T>
      </View>
      <View style={styles.prizeBox}>
        <View style={styles.flex}>
          <T size={10.5} w={800} em={0.12} color={jt.white65}>
            PRIZE POOL
          </T>
          <T size={20} w={900} color={jt.lime}>
            {inr(t.prizePool)}
          </T>
        </View>
        <View style={styles.vline} />
        <View style={styles.flex}>
          <T size={10.5} w={800} em={0.12} color={jt.white65}>
            TEAM SIZE
          </T>
          <T size={16} w={900} color={jt.white} numberOfLines={1}>
            {teamSize(t.squadMin, t.squadMax)}
          </T>
        </View>
      </View>
      <View style={styles.featTrack}>
        <View style={[styles.featFill, { width: `${(t.slotsFilled / t.slotsTotal) * 100}%` }]} />
      </View>
      <View style={styles.between}>
        <T size={12} w={700} color={jt.white80}>
          {t.slotsFilled}/{t.slotsTotal} {t.feeUnit === 'team' ? 'teams' : 'players'} in
        </T>
        <T size={12} w={800} color={jt.lime}>
          {left} spots left
        </T>
      </View>
      <View style={styles.featBottom}>
        {registered ? <RegisteredPill big /> : <FeePill fee={t.fee} unit={feeUnitLabel(t.feeUnit)} height={44} size={15} prefix="From" />}
        <View style={styles.featArrow}>
          <Ionicons name="arrow-forward" size={22} color={jt.ink} />
        </View>
      </View>
    </PressScale>
  );
}

export const featuredClosesIn = (t: JoinTournamentItem) => closesIn(t.registrationClosesAt);

export function ListSkeleton() {
  return (
    <SkeletonGroup style={styles.skel}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.row, styles.skelRow]}>
          <Skeleton width={54} height={54} r={18} />
          <View style={styles.flex}>
            <Skeleton width="80%" height={16} />
            <Skeleton width="55%" height={12} style={styles.mt8} />
            <Skeleton width="45%" height={12} style={styles.mt4} />
            <Skeleton width={110} height={28} r={14} style={styles.mt8} />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}

// ── sheets ────────────────────────────────────────────────────────────────
function Kicker({ children }: { children: string }) {
  return (
    <T size={13} w={800} em={0.24} color={jt.kicker} style={styles.kicker}>
      {children}
    </T>
  );
}

export function RangeSheet({ visible, value, place, onPick, onClose }: { visible: boolean; value: number; place: string; onPick: (km: number) => void; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} hideClose accessibilityLabel="Search range">
      <Kicker>SEARCH RANGE</Kicker>
      <View style={styles.rangeRow} accessibilityRole="radiogroup">
        {RANGES.map((r) => {
          const on = r === value;
          return (
            <Pressable
              key={r}
              onPress={() => {
                select();
                onPick(r);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${r} km`}
              style={[styles.rangeBtn, on && styles.limeBg]}
            >
              <T size={20} w={900} color={jt.ink}>
                {r}
              </T>
              <T size={11} w={700} color={jt.ink}>
                km
              </T>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.sheetFoot}>
        <Ionicons name="location" size={15} color={jt.blue} />
        <T size={13} color={jt.mute} numberOfLines={1}>
          From your location · {place}
        </T>
      </View>
    </BottomSheet>
  );
}

export function DateSheet({ visible, value, onPick, onClose }: { visible: boolean; value: DatePreset; onPick: (p: DatePreset) => void; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} hideClose accessibilityLabel="Date">
      <Kicker>WHEN DO YOU WANT TO PLAY?</Kicker>
      <View style={styles.list} accessibilityRole="radiogroup">
        {DATE_PRESETS.map((d) => {
          const on = d.id === value;
          return (
            <Pressable
              key={d.id}
              onPress={() => {
                select();
                onPick(d.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.dateRow, on && styles.limeBg]}
            >
              <T size={15.5} w={on ? 900 : 700} color={jt.ink}>
                {d.label}
              </T>
              <T size={12.5} color={on ? jt.ink : jt.mute}>
                {presetRangeLabel(d.id)}
              </T>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const SORTS: { id: SortKey; label: string }[] = [
  { id: 'soonest', label: 'Soonest' },
  { id: 'nearest', label: 'Nearest' },
  { id: 'fee', label: 'Fee low–high' },
  { id: 'prize', label: 'Prize high–low' },
];
export const sortLabel = (s: SortKey) => SORTS.find((x) => x.id === s)!.label;

export function SortSheet({ visible, value, onPick, onClose }: { visible: boolean; value: SortKey; onPick: (s: SortKey) => void; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} hideClose accessibilityLabel="Sort">
      <Kicker>SORT BY</Kicker>
      <View style={styles.list} accessibilityRole="radiogroup">
        {SORTS.map((s) => {
          const on = s.id === value;
          return (
            <Pressable
              key={s.id}
              onPress={() => {
                select();
                onPick(s.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.dateRow, on && styles.limeBg]}
            >
              <T size={15.5} w={on ? 900 : 700} color={jt.ink}>
                {s.label}
              </T>
              {on && <Ionicons name="checkmark" size={20} color={jt.ink} />}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const LEVELS: (Level | undefined)[] = [undefined, 'Beginner friendly', 'Intermediate+', 'Open', 'All levels'];

export function ChoiceChips<V>({ options, value, onPick }: { options: { label: string; v: V }[]; value: V; onPick: (v: V) => void }) {
  return (
    <View style={styles.chipWrap}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable
            key={o.label}
            onPress={() => {
              select();
              onPick(o.v);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.choice, on && styles.limeBg]}
          >
            <T size={13.5} w={on ? 900 : 700} color={jt.ink}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Filters: sport, max fee, level, entry type, prize. */
export function FiltersSheet({ visible, sports, sport, onSport, value, onChange, onClose }: { visible: boolean; sports: string[]; sport: string | undefined; onSport: (id: string | undefined) => void; value: QuickFilters; onChange: (f: QuickFilters) => void; onClose: () => void }) {
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose} hideClose accessibilityLabel="Filters">
      <Kicker>FILTERS</Kicker>
      <ScrollView style={{ maxHeight: height * 0.6 }} showsVerticalScrollIndicator={false}>
        <T size={13} w={800} color={jt.ink}>
          Sport
        </T>
        <ChoiceChips options={[{ label: 'All', v: undefined as string | undefined }, ...sports.map((id) => ({ label: catalogById(id)?.name ?? id, v: id as string | undefined }))]} value={sport} onPick={onSport} />
        <T size={13} w={800} color={jt.ink} style={styles.fLabel}>
          Entry fee
        </T>
        <ChoiceChips options={FEES.map((f) => ({ label: f.label, v: f.v }))} value={value.maxFee} onPick={(v) => onChange({ ...value, maxFee: v })} />
        <T size={13} w={800} color={jt.ink} style={styles.fLabel}>
          Level
        </T>
        <ChoiceChips options={LEVELS.map((l) => ({ label: l ?? 'Any', v: l }))} value={value.level} onPick={(v) => onChange({ ...value, level: v })} />
        <T size={13} w={800} color={jt.ink} style={styles.fLabel}>
          Entry type
        </T>
        <ChoiceChips
          options={[
            { label: 'Any', v: undefined },
            { label: 'Team', v: 'team' as const },
            { label: 'Solo', v: 'solo' as const },
          ]}
          value={value.entry}
          onPick={(v) => onChange({ ...value, entry: v })}
        />
        <T size={13} w={800} color={jt.ink} style={styles.fLabel}>
          Prize
        </T>
        <ChoiceChips
          options={[
            { label: 'Any', v: false },
            { label: '₹20k+', v: true },
          ]}
          value={!!value.prize20k}
          onPick={(v) => onChange({ ...value, prize20k: v })}
        />
      </ScrollView>
      <View style={styles.filterFoot}>
        <Pressable
          onPress={() => {
            onSport(undefined);
            onChange({});
          }}
          hitSlop={8} accessibilityRole="button" style={styles.resetBtn}>
          <T size={14} w={800} color={jt.blue}>
            Reset
          </T>
        </Pressable>
        <PressScale scale={0.97} onPress={onClose} accessibilityRole="button" accessibilityLabel="Show results" wrapStyle={styles.flex} style={styles.showBtn}>
          <T size={15} w={900} color={jt.lime}>
            Show results
          </T>
        </PressScale>
      </View>
    </BottomSheet>
  );
}

export function AreaSheet({
  visible,
  areas,
  value,
  usingGps,
  onPick,
  onGps,
  onClose,
}: {
  visible: boolean;
  areas: Area[];
  value: Area;
  usingGps: boolean;
  onPick: (a: Area) => void;
  onGps: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} hideClose accessibilityLabel="Choose area">
      <Kicker>YOUR AREA</Kicker>
      <Pressable onPress={onGps} accessibilityRole="button" style={[styles.dateRow, usingGps && styles.limeBg]}>
        <View style={styles.gpsRow}>
          <MaterialCommunityIcons name="crosshairs-gps" size={18} color={jt.blue} />
          <T size={15.5} w={usingGps ? 900 : 700} color={jt.ink}>
            Use my current location
          </T>
        </View>
      </Pressable>
      <View style={styles.chipWrap}>
        {areas.map((a) => {
          const on = !usingGps && a === value;
          return (
            <Pressable key={a} onPress={() => onPick(a)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.choice, on && styles.limeBg]}>
              <T size={13.5} w={on ? 900 : 700} color={jt.ink}>
                {a}
              </T>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

/** Two-column "Range / Date" tile on blue. */
export function HeaderTile({ kind, label, value, onPress }: { kind: 'range' | 'date'; label: string; value: string; onPress: () => void }) {
  // Narrow phones: smaller icon square + value so "This weekend" / "Next 7 days" fit.
  const narrow = useWindowDimensions().width < 400;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. Change`}
      style={({ pressed }) => [styles.tile, narrow && styles.tileNarrow, pressed && styles.tilePressed]}
    >
      <View style={[styles.tileIcon, narrow && styles.tileIconNarrow, kind === 'range' ? styles.tileIconRange : styles.tileIconDate]}>
        {kind === 'range' ? <Ionicons name="navigate" size={20} color={jt.lime} /> : <MaterialCommunityIcons name="calendar-month-outline" size={21} color={jt.ink} />}
      </View>
      <View style={styles.flex}>
        <T size={12.5} w={600} color={jt.white65} numberOfLines={1}>
          {label}
        </T>
        <T size={narrow ? 15 : 17} w={900} color={jt.white} numberOfLines={1}>
          {value}
        </T>
      </View>
      <Ionicons name="chevron-down" size={narrow ? 18 : 20} color={jt.lime} />
    </Pressable>
  );
}

export function SectionRow({ title, right, size = 17 }: { title: string; right?: ReactNode; size?: number }) {
  return (
    <View style={styles.section}>
      <T size={size} w={900} color={jt.deep} accessibilityRole="header" style={styles.flex} numberOfLines={1}>
        {title}
      </T>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  fee: { backgroundColor: jt.lime, justifyContent: 'center', alignSelf: 'flex-start' },
  unit: { opacity: 0.7 },
  slots: { flexShrink: 1, maxWidth: 130, gap: 4, alignItems: 'flex-end' },
  track: { width: 110, maxWidth: '100%', height: 5, borderRadius: 3, backgroundColor: jt.line, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  row: { flexDirection: 'row', gap: 14, backgroundColor: jt.white, borderRadius: 24, padding: 16, boxShadow: `0px 6px 18px ${jt.shadow6}`, borderWidth: 2, borderColor: jt.white },
  rowSelected: { borderColor: jt.blue },
  rowIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: jt.paleLime, alignItems: 'center', justifyContent: 'center' },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 },
  featWrap: { marginHorizontal: 20 },
  feat: { borderRadius: 26, backgroundColor: jt.blue, padding: 20, overflow: 'hidden' },
  featRing: { position: 'absolute', right: -70, top: -70, width: 220, height: 220, borderRadius: 110, borderWidth: 28, borderColor: jt.lime12 },
  featBadge: { position: 'absolute', right: 18, top: 18, width: 64, height: 64, borderRadius: 32, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', gap: 6, marginRight: 76 },
  tagFixed: { flexShrink: 0 },
  tag: { height: 24, borderRadius: 12, paddingHorizontal: 10, justifyContent: 'center', flexShrink: 1 },
  // Always two lines tall so cards in the carousel line up.
  featName: { marginTop: 14, marginRight: 60, minHeight: 54 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  prizeBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: jt.white10, borderRadius: 16, padding: 14, marginTop: 16 },
  vline: { width: 1, alignSelf: 'stretch', backgroundColor: jt.white16 },
  featTrack: { height: 6, borderRadius: 3, backgroundColor: jt.white18, marginTop: 16, overflow: 'hidden' },
  featFill: { height: 6, borderRadius: 3, backgroundColor: jt.lime },
  featBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  featArrow: { width: 64, height: 44, borderRadius: 22, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  skel: { gap: 12, paddingHorizontal: 20 },
  skelRow: { borderColor: jt.white },
  kicker: { marginTop: 4, marginBottom: 14 },
  rangeRow: { flexDirection: 'row', gap: 10 },
  rangeBtn: { flex: 1, height: 60, borderRadius: 16, backgroundColor: jt.cool, alignItems: 'center', justifyContent: 'center' },
  limeBg: { backgroundColor: jt.lime },
  sheetFoot: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, marginBottom: 4 },
  list: { gap: 8 },
  dateRow: { height: 56, borderRadius: 16, backgroundColor: jt.cool, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  gpsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  choice: { minHeight: 40, borderRadius: 20, backgroundColor: jt.cool, paddingHorizontal: 14, justifyContent: 'center' },
  fLabel: { marginTop: 14 },
  filterFoot: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 22 },
  resetBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  showBtn: { height: 52, borderRadius: 26, backgroundColor: jt.deep, alignItems: 'center', justifyContent: 'center' },
  tile: {
    flex: 1,
    height: 72,
    borderRadius: 20,
    backgroundColor: jt.white10,
    borderWidth: 1,
    borderColor: jt.white16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 10,
    paddingRight: 12,
  },
  tilePressed: { backgroundColor: jt.white18 },
  tileNarrow: { gap: 7, paddingLeft: 8, paddingRight: 8 },
  tileIconNarrow: { width: 36, height: 36 },
  tileIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileIconRange: { backgroundColor: jt.deep, borderWidth: 1.5, borderColor: jt.lime35 },
  tileIconDate: { backgroundColor: jt.lime },
  section: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 10, minHeight: 28 },
});
