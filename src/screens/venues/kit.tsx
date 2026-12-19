import Ionicons from '@expo/vector-icons/Ionicons';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { CoreSport } from '@/data/types';
import { venuePhoto } from '@/components/live/LiveMatchCard';
import { PressableScale } from '@/components/ui/Pressable';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { photoUri } from '@/services/venues';
import { fontFamily } from '@/theme';
import { COURT, mainSport, VENUE_FACILITIES, VENUE_SPORTS } from '@/venues/config';
import { DAY_NAMES, hourLabel } from '@/venues/rules';
import type { Venue } from '@/venues/types';

type Icon = keyof typeof Ionicons.glyphMap;

/** Venues look: navy, lime and white, hairlines instead of cards, real court markings. */
export const vn = {
  navy: '#0B1633',
  lime: '#D7FF00',
  white: '#FFFFFF',
  muted: '#56627F',
  mutedOnNavy: '#B9C3DD',
  grey: '#F1F3F9',
  line: '#DFE4EE',
  knobOff: '#8592B3',
  red: '#B3261E',
  green: '#1B7F3B',
  amber: '#A85B00',
  onPhoto: 'rgba(255,255,255,0.18)',
} as const;
export const PAD = 20;

export function Court({ sport, width, color, stroke = 1.7 }: { sport: 'all' | CoreSport; width: number; color: string; stroke?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={(width * 44) / 64} viewBox="0 0 64 44">
        <Path d={COURT[sport]} fill="none" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** The venue's own photo, else the night-ground picture of its sport. */
export const photoOf = (v: Venue) => (v.photos[0] ? { uri: photoUri(v.photos[0].url) } : venuePhoto(mainSport(v.sports)));

/** Darkens a photo at the top and melts it into the navy below. */
export function PhotoFade({ width, height }: { width: number; height: number }) {
  const id = `vn${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" style={styles.fade}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={vn.navy} stopOpacity={0.55} />
            <Stop offset="0.45" stopColor={vn.navy} stopOpacity={0.08} />
            <Stop offset="0.72" stopColor={vn.navy} stopOpacity={0.55} />
            <Stop offset="1" stopColor={vn.navy} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export const Tick = ({ size = 22 }: { size?: number }) => (
  <View accessible accessibilityLabel="Verified by Mera Maidaan" style={[styles.tick, { width: size, height: size, borderRadius: size / 2 }]}>
    <Ionicons name="checkmark" size={size * 0.64} color={vn.navy} />
  </View>
);

/** Heavy italic heading. */
export function Title({ children, size = 25, color = vn.navy, style }: { children: ReactNode; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <T size={size} lh={Math.round(size * 1.12)} color={color} accessibilityRole="header" style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
        {children}
      </T>
    </View>
  );
}

export function RoundButton({ icon, label, onPress, dark }: { icon: Icon; label: string; onPress: () => void; dark?: boolean }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.round, { backgroundColor: dark ? vn.onPhoto : vn.grey }]}>
      <Ionicons name={icon} size={22} color={dark ? vn.white : vn.navy} />
    </PressableScale>
  );
}

/** The one big lime button of a page. */
export function BigButton({ label, onPress, busy, disabled }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  const off = busy || disabled;
  return (
    <PressableScale onPress={onPress} disabled={off} accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }} style={[styles.big, off && styles.dim]}>
      <T size={16} w={800} color={vn.navy} align="center">
        {label}
      </T>
    </PressableScale>
  );
}

export function GreyButton({ label, icon, onPress, color = vn.navy, disabled, style }: { label: string; icon?: Icon; onPress: () => void; color?: string; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} style={[styles.grey, disabled && styles.dim, style]}>
      {icon ? <Ionicons name={icon} size={19} color={color} /> : null}
      <T size={15.5} w={800} color={color}>
        {label}
      </T>
    </PressableScale>
  );
}

/** Court-marking sport button. Selected: navy with lime lines. */
export function SportButton({ sport, label, on, onPress, radio }: { sport: 'all' | CoreSport; label: string; on: boolean; onPress: () => void; radio?: boolean }) {
  return (
    <PressableScale
      onPress={() => {
        select();
        onPress();
      }}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      style={radio ? styles.sport : styles.tile}
    >
      <View style={[styles.court, !radio && styles.tileCourt, on && { backgroundColor: vn.navy }]}>
        <Court sport={sport} width={radio ? 56 : 64} color={on ? vn.lime : vn.navy} />
      </View>
      <T size={14} w={on ? 800 : 600} color={vn.navy} align="center" numberOfLines={1}>
        {label}
      </T>
    </PressableScale>
  );
}

/** Pick any number of sports, three to a row. */
export function SportTiles({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <View style={styles.tiles}>
      {VENUE_SPORTS.map((s) => (
        <SportButton key={s.id} sport={s.id} label={s.label} on={value.includes(s.id)} onPress={() => onChange(toggled(value, s.id))} />
      ))}
    </View>
  );
}
const toggled = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** Tabs with a lime underline. `count` puts a big number over the label. */
export function UnderTabs<V extends string>({ options, value, onChange }: { options: { v: V; label: string; count?: number }[]; value: V | null; onChange: (v: V) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable
            key={o.v}
            onPress={() => {
              select();
              onChange(o.v);
            }}
            accessibilityRole="tab"
            accessibilityLabel={o.count === undefined ? o.label : `${o.label}, ${o.count}`}
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && styles.tabOn]}
          >
            {o.count === undefined ? null : (
              <T size={28} lh={32} w={800} color={on ? vn.navy : vn.muted}>
                {o.count}
              </T>
            )}
            <T size={o.count === undefined ? 16 : 13.5} w={on ? 800 : 700} color={on ? vn.navy : vn.muted} numberOfLines={1}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function FacilityList({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <View style={styles.facilities}>
      {VENUE_FACILITIES.map((f) => {
        const on = value.includes(f.id);
        return (
          <Pressable
            key={f.id}
            onPress={() => {
              select();
              onChange(toggled(value, f.id));
            }}
            accessibilityRole="checkbox"
            accessibilityLabel={f.id}
            accessibilityState={{ checked: on }}
            style={styles.facility}
          >
            <Ionicons name={f.icon} size={20} color={vn.navy} />
            <T size={14.5} lh={18} w={on ? 800 : 600} color={vn.navy} style={styles.flex}>
              {f.id}
            </T>
            <View style={[styles.check, on && styles.checkOn]}>{on ? <Ionicons name="checkmark" size={15} color={vn.navy} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SwitchRow({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => {
        select();
        onChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityLabel={`${label}. ${hint}`}
      accessibilityState={{ checked: value }}
      style={styles.switchRow}
    >
      <View style={styles.flex}>
        <T size={16} w={800} color={vn.navy}>
          {label}
        </T>
        <T size={14} color={vn.muted}>
          {hint}
        </T>
      </View>
      <View style={[styles.track, value && { backgroundColor: vn.navy }]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

/** Drag or tap. Screen readers use swipe up / down. */
export function Slider({ label, value, min, max, step, text, onChange }: { label: string; value: number; min: number; max: number; step: number; text: string; onChange: (v: number) => void }) {
  const [w, setW] = useState(0);
  const left = useRef(0);
  const put = (x: number) => {
    if (!w) return;
    const raw = min + (Math.max(0, Math.min(1, (x - KNOB / 2) / (w - KNOB))) * (max - min));
    const v = Math.max(min, Math.min(max, min + Math.round((raw - min) / step) * step));
    if (v !== value) onChange(v);
  };
  const at = ((value - min) / (max - min)) * Math.max(0, w - KNOB);
  return (
    <View style={styles.slider}>
      <View style={styles.sliderHead}>
        <T size={14.5} w={600} color={vn.muted} style={styles.flex}>
          {label}
        </T>
        <T size={25} lh={30} w={800} color={vn.navy}>
          {text}
        </T>
      </View>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.max(min, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          left.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
          put(e.nativeEvent.locationX);
        }}
        onResponderMove={(e) => put(e.nativeEvent.pageX - left.current)}
        style={styles.sliderTouch}
      >
        <View pointerEvents="none" style={styles.rail} />
        <View pointerEvents="none" style={[styles.rail, styles.railOn, { width: at + KNOB / 2 }]} />
        <View pointerEvents="none" style={[styles.sliderKnob, { left: at }]} />
      </View>
    </View>
  );
}
const KNOB = 22;

/** An hour of the day with − and +. Empty until somebody sets it. */
export function HourRow({ label, value, start, min, max, onChange, error }: { label: string; value: number | null; start: number; min: number; max: number; onChange: (v: number | null) => void; error?: string }) {
  const step = (d: number) => {
    select();
    onChange(value === null ? start : Math.max(min, Math.min(max, value + d)));
  };
  return (
    <View>
      <View style={styles.hour}>
        <View style={styles.flex}>
          <T size={16} w={800} color={vn.navy}>
            {label}
          </T>
          {value === null ? null : (
            <Pressable onPress={() => onChange(null)} accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={10}>
              <T size={14} w={600} color={vn.muted}>
                Clear
              </T>
            </Pressable>
          )}
        </View>
        <RoundButton icon="remove" label={`${label}, earlier`} onPress={() => step(-1)} />
        <T size={17} w={800} color={value === null ? vn.muted : vn.navy} align="center" style={styles.hourValue} accessibilityLiveRegion="polite">
          {value === null ? 'Not set' : hourLabel(value)}
        </T>
        <RoundButton icon="add" label={`${label}, later`} onPress={() => step(1)} />
      </View>
      <Note error={error} />
    </View>
  );
}

/** The week as bars. Tap a day to close it or open it. */
export function DayRows({ value, hours, off, onChange }: { value: number[]; hours: string; off: string; onChange: (v: number[]) => void }) {
  return (
    <View style={styles.days}>
      {DAY_NAMES.map((name, i) => {
        const on = value.includes(i);
        return (
          <Pressable
            key={name}
            onPress={() => {
              select();
              onChange(on ? value.filter((d) => d !== i) : [...value, i].sort());
            }}
            accessibilityRole="switch"
            accessibilityLabel={`${name}, ${on ? hours : off}`}
            accessibilityState={{ checked: on }}
            style={styles.dayRow}
          >
            <T size={15.5} w={700} color={vn.navy} style={styles.dayName}>
              {name.slice(0, 3)}
            </T>
            <View style={[styles.dayBar, on && { backgroundColor: vn.navy }]}>
              <T size={15.5} w={700} color={on ? vn.white : vn.muted}>
                {on ? hours : off}
              </T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pick one, with a line of explanation under each choice. */
export function PickList<V extends string>({ options, value, onChange }: { options: { v: V; label: string; hint: string }[]; value: V | null; onChange: (v: V) => void }) {
  return (
    <View accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable
            key={o.v}
            onPress={() => {
              select();
              onChange(o.v);
            }}
            accessibilityRole="radio"
            accessibilityLabel={`${o.label}. ${o.hint}`}
            accessibilityState={{ checked: on }}
            style={styles.pickRow}
          >
            <View style={styles.flex}>
              <T size={17.5} lh={22} w={800} color={vn.navy}>
                {o.label}
              </T>
              <T size={14.5} lh={20} w={500} color={vn.muted}>
                {o.hint}
              </T>
            </View>
            <View style={[styles.check, styles.pickCheck, on && styles.checkOn]}>{on ? <Ionicons name="checkmark" size={18} color={vn.navy} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Small label, big value, navy underline. */
export function LineInput({
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  keyboardType,
  maxLength,
  multiline,
  style,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  multiline?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <T size={14} w={600} color={vn.muted}>
        {label}
      </T>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#7A859F"
        keyboardType={keyboardType}
        maxLength={maxLength}
        multiline={multiline}
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.3}
        style={[styles.lineInput, multiline && styles.multi, !!error && { borderColor: vn.red }]}
      />
      <Note error={error} hint={hint} />
    </View>
  );
}

export function Note({ error, hint }: { error?: string; hint?: string }) {
  if (!error && !hint) return null;
  return (
    <T size={13.5} lh={19} w={error ? 700 : 500} color={error ? vn.red : vn.muted} accessibilityLiveRegion={error ? 'polite' : undefined} style={styles.note}>
      {error ?? hint}
    </T>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  fade: { position: 'absolute', top: 0, left: 0 },
  tick: { backgroundColor: vn.lime, alignItems: 'center', justifyContent: 'center' },
  hour: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 66, borderTopWidth: 1, borderTopColor: vn.line },
  hourValue: { width: 74 },
  days: { gap: 6 },
  dayRow: { minHeight: 46, flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  dayName: { width: 42, alignSelf: 'center' },
  dayBar: { flex: 1, borderRadius: 10, backgroundColor: vn.grey, justifyContent: 'center', paddingHorizontal: 14 },
  pickRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: vn.line },
  pickCheck: { width: 30, height: 30, borderRadius: 15 },
  multi: { minHeight: 92, textAlignVertical: 'top', fontSize: 16, lineHeight: 22 },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 56, borderRadius: 16, backgroundColor: vn.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  grey: { minHeight: 52, borderRadius: 14, backgroundColor: vn.grey, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  dim: { opacity: 0.5 },
  sport: { width: 84, gap: 6 },
  court: { height: 62, borderRadius: 14, backgroundColor: vn.grey, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '3%', rowGap: 14 },
  tile: { width: '31.333%', gap: 6 },
  tileCourt: { height: 74 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: vn.line },
  tab: { flex: 1, minHeight: 46, paddingVertical: 10, justifyContent: 'center', borderBottomWidth: 4, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: { borderBottomColor: vn.lime },
  facilities: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  facility: { width: '47.5%', minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 9, borderBottomWidth: 1, borderBottomColor: vn.line },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#A9B4CF', alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: vn.lime, borderColor: vn.lime },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, borderTopWidth: 1, borderTopColor: vn.line },
  track: { width: 54, height: 32, borderRadius: 16, backgroundColor: vn.knobOff, padding: 4 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: vn.white },
  knobOn: { backgroundColor: vn.lime, marginLeft: 22 },
  slider: { gap: 4 },
  sliderHead: { flexDirection: 'row', alignItems: 'flex-end' },
  sliderTouch: { height: 44, justifyContent: 'center' },
  rail: { position: 'absolute', left: 0, right: 0, height: 8, borderRadius: 4, backgroundColor: vn.line },
  railOn: { right: undefined, backgroundColor: vn.navy },
  sliderKnob: { position: 'absolute', width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: vn.navy, borderWidth: 3, borderColor: vn.white, boxShadow: '0 1px 5px rgba(11,22,51,0.35)' },
  lineInput: { minHeight: 46, paddingVertical: 8, paddingHorizontal: 0, borderBottomWidth: 2, borderColor: vn.navy, color: vn.navy, fontFamily: fontFamily.bodyBold, fontSize: 18 },
  note: { marginTop: 6 },
});
