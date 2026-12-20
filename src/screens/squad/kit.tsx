import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useId, useMemo, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { initialsColorOn, SQUAD_LIMITS, SQUAD_SPORTS } from '@/config/squad';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { bindSquadSession, squadIdentity, squads } from '@/services/squads';
import type { PlayerProfile } from '@/squad/types';
import { useSession } from '@/state/session';
import { ch, fontFamily } from '@/theme';

/** Squad palette: brand navy, lime, white 10 px cards (owner spec). Text on lime is always navy. */
export const sq = {
  navy: ch.navy,
  navyRaised: ch.navyRaised,
  lime: ch.lime,
  neon: ch.neon,
  page: ch.page,
  card: ch.white,
  white: ch.white,
  text: ch.text,
  muted: ch.muted,
  mutedOnNavy: ch.mutedOnNavy,
  border: ch.border,
  grey: ch.grey,
  green: ch.greenText,
  greenTint: ch.greenTint,
  amber: ch.amberText,
  amberTint: ch.amberTint,
  red: ch.loss,
  redTint: ch.lostBg,
  white12: ch.white12,
  shadow: ch.rowShadow,
  radius: 10,
} as const;

/** Side padding of the Squad pages. */
export const PAGE_PAD = 20;
/** Space between blocks on the Squad page (header parts, search, chips, sections). */
export const BLOCK_GAP = 14;
/** Space between list rows (cards). */
export const ROW_GAP = 8;

/**
 * One page layout for the three Squad sections (Find Players, Explore Teams, My Squads), so they
 * line up and none looks bigger than another. Each section scrolls under the fixed top part.
 */
export const page = StyleSheet.create({
  /** Scroll content: side padding, first block one gap below the tabs. Add the bottom inset. */
  content: { paddingHorizontal: PAGE_PAD, paddingTop: BLOCK_GAP },
  /** A column of blocks (list header, My Squads body). */
  stack: { gap: BLOCK_GAP },
  /** List header: blocks above the first card, one gap before it. */
  head: { gap: BLOCK_GAP, marginBottom: BLOCK_GAP },
  /** A column of cards. */
  rows: { gap: ROW_GAP },
  rowGap: { height: ROW_GAP },
  /** Footer under a list. */
  footer: { paddingTop: BLOCK_GAP, gap: ROW_GAP },
  /** "{n} players · place" + sort label row. */
  scope: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1, minWidth: 0 },
});
/** Bottom padding for a section's scroll content: clears the floating bottom dock (see useTabBarSpace). */
export const pageBottom = (dockSpace: number) => ({
  paddingBottom: dockSpace + 28,
});
/** The page's top part scrolls with each list, edge to edge inside the list's own side padding. */
export const SquadTop = ({ children }: { children: ReactNode }) => <View style={topStyle}>{children}</View>;
const topStyle = { marginHorizontal: -PAGE_PAD, marginTop: -BLOCK_GAP };
/** A section opens from its top, so the tab just pressed stays in view. */
export function useFromTop(on: boolean, toTop: () => void) {
  const go = useEffectEvent(toTop);
  useEffect(() => {
    if (on) go();
  }, [on]);
}
export const LIMIT_MESSAGE = `You're in ${SQUAD_LIMITS.maxSquadsPerUser} squads, the maximum. Leave one to create, join or accept another.`;

/** Binds the signed-in player to the Squad service and returns the session bits screens need. */
export function useSquadSession() {
  const { user, isGuest } = useSession();
  const who = useMemo(() => (!isGuest && user ? squadIdentity(user) : null), [isGuest, user]);
  // Bound during render so the very first request of a screen already carries the caller.
  bindSquadSession(who);
  return { me: who, isGuest: !who };
}

/**
 * The signed-in player's own profile (badge, sports) for the header avatar, the badge screen and previews.
 * Reloads with `reload()` (e.g. on focus after saving the badge).
 */
export function useMyProfile() {
  const { me } = useSquadSession();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const id = me?.id ?? null;
  const reload = useCallback(() => {
    if (!id) return setProfile(null);
    squads
      .getPlayer(id)
      .then(setProfile)
      .catch(() => {});
  }, [id]);
  return { profile: id ? profile : null, reload };
}

/** Navy "neumorphic" fill from the canvas (145° #1A2A57 → #0B1633), drawn behind a card's content.
 * The fill sits in a View: on iPhone and Android a "100%" size leaves out the parent's padding. */
export function NavyFill({ radius }: { radius: number }) {
  const gid = `navy${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#1A2A57" />
            <Stop offset="0.7" stopColor="#0B1633" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={radius} ry={radius} fill={`url(#${gid})`} />
      </Svg>
    </View>
  );
}

/** Small caps section label (e.g. "MY SQUADS · 2 of 5"). */
export function Label({ children, style, color = '#5B6A94' }: { children: ReactNode; style?: StyleProp<ViewStyle>; color?: string }) {
  return (
    <T size={13} w={700} color={color} em={0.09} upper accessibilityRole="header" style={style as never}>
      {children}
    </T>
  );
}

/** White sub-page header from the canvas: grey round back button, italic title, one meta line. */
export function SubHeader({ title, sub, onBack, right, tabs }: { title: string; sub?: string; onBack: () => void; right?: ReactNode; /** White tabs follow straight below: no round corners between them. */ tabs?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.sub, { paddingTop: insets.top + 14 }, tabs && styles.subTabs]}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.xbtn}>
        <Ionicons name="chevron-back" size={22} color={sq.text} />
      </Pressable>
      <View style={styles.flex}>
        <T size={28} w={800} color="#0B1C46" numberOfLines={1} accessibilityRole="header" style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
          {title}
        </T>
        {sub ? (
          <T size={13} w={500} color="#5B6A94" numberOfLines={1}>
            {sub}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Pill sport chips (one at a time). Selected: navy with lime text. */
export function SportChips({ value, onChange, allLabel }: { value: string | null; onChange: (v: string | null) => void; allLabel?: string }) {
  const options = [...(allLabel ? [{ id: null as string | null, name: allLabel }] : []), ...SQUAD_SPORTS.map((s) => ({ id: s.id as string | null, name: s.name }))];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel="Sport">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id ?? 'all'}
            onPress={() => {
              select();
              onChange(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <T size={14} w={700} color={on ? sq.lime : '#0B1C46'}>
              {o.name}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Round search field + navy filter button with a lime count badge. */
export function SearchFilterRow({
  value,
  onChange,
  placeholder,
  inputRef,
  filterCount,
  onFilter,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  filterCount: number;
  onFilter: () => void;
}) {
  return (
    <View style={styles.searchRow}>
      <View style={styles.search}>
        <Ionicons name="search-outline" size={20} color="#5B6A94" />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor="#5B6A94"
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel={placeholder}
          style={styles.searchInput}
        />
        {value ? (
          <Pressable onPress={() => onChange('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search text">
            <Ionicons name="close-circle" size={18} color="#5B6A94" />
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={onFilter} accessibilityRole="button" accessibilityLabel={filterCount ? `Filters, ${filterCount} on` : 'Filters'} style={styles.filterBtn}>
        <Ionicons name="options-outline" size={22} color={sq.white} />
        {filterCount ? (
          <View style={styles.fBadge}>
            <T size={12} w={800} color={sq.navy}>
              {filterCount}
            </T>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

/** The filter menu behind the filter button: one row per filter, each opens its own pick-one sheet. */
export function FilterMenu({
  visible,
  rows,
  onPick,
  onClear,
  onClose,
}: {
  visible: boolean;
  rows: { key: string; label: string; value?: string }[];
  onPick: (key: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const active = rows.filter((r) => r.value).length;
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Filters">
      <View>
        {rows.map((r) => (
          <Pressable key={r.key} onPress={() => onPick(r.key)} accessibilityRole="button" accessibilityLabel={`${r.label}: ${r.value ?? 'any'}`} style={styles.menuRow}>
            <T size={15} w={700} color={sq.text} style={styles.flex}>
              {r.label}
            </T>
            <T size={14} w={r.value ? 800 : 500} color={r.value ? sq.navy : sq.muted} numberOfLines={1} style={styles.menuValue}>
              {r.value ?? 'Any'}
            </T>
            <Ionicons name="chevron-forward" size={16} color={sq.muted} />
          </Pressable>
        ))}
        <View style={styles.menuFoot}>
          <Btn kind="outline" label={active ? `Clear all (${active})` : 'Clear all'} onPress={onClear} disabled={!active} flex />
          <Btn kind="navy" label="Done" onPress={onClose} flex />
        </View>
      </View>
    </BottomSheet>
  );
}

/** Barlow 800 italic heading (brand). */
export function H({
  children,
  size = 22,
  color = sq.text,
  upper = true,
  style,
  oneLine,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  upper?: boolean;
  style?: StyleProp<ViewStyle>;
  oneLine?: boolean;
}) {
  return (
    <T numberOfLines={oneLine ? 1 : undefined} size={size} w={800} color={color} upper={upper} lh={size + 4} accessibilityRole="header" style={[{ fontFamily: fontFamily.bodyHeavyItalic }, style as never]}>
      {children}
    </T>
  );
}

/** Navy header band with back button, title and an optional right slot. Content sheet overlaps it. */
export function SquadHeader({ title, kicker, back = true, right, children }: { title: string; kicker?: string; back?: boolean; right?: ReactNode; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      <View style={styles.headerRow}>
        {back ? (
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={styles.round}
            hitSlop={6}
          >
            <Ionicons name="chevron-back" size={22} color={sq.white} />
          </Pressable>
        ) : (
          <View style={styles.round0} />
        )}
        <View style={styles.headerRight}>{right}</View>
      </View>
      {kicker ? (
        <T size={12} w={800} color={sq.lime} em={0.14} upper style={styles.kicker}>
          {kicker}
        </T>
      ) : null}
      <H size={30} color={sq.white}>
        {title}
      </H>
      {children}
    </View>
  );
}

export function HeaderIcon({ icon, label, onPress, badge }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; badge?: number }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.round} hitSlop={6}>
      <Ionicons name={icon} size={20} color={sq.white} />
      {badge ? (
        <View style={styles.badge}>
          <T size={10} w={900} color={sq.navy}>
            {badge > 9 ? '9+' : badge}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Squad logo, or its initials on the squad colour. */
export function Crest({ name, initials, color, logo, size = 46 }: { name: string; initials: string; color: string; logo?: string | null; size?: number }) {
  const r = Math.round(size * 0.22);
  if (logo) return <Image source={{ uri: logo }} style={{ width: size, height: size, borderRadius: r }} accessibilityLabel={`${name} logo`} contentFit="cover" />;
  return (
    <View style={[styles.crest, { width: size, height: size, borderRadius: r, backgroundColor: color }]} accessibilityLabel={`${name} crest`}>
      <T size={size * 0.34} w={900} color={initialsColorOn(color)}>
        {initials}
      </T>
    </View>
  );
}

type Tone = 'lime' | 'navy' | 'grey' | 'green' | 'amber' | 'red';
const TONE: Record<Tone, { bg: string; fg: string }> = {
  lime: { bg: sq.lime, fg: sq.navy },
  navy: { bg: sq.navy, fg: sq.white },
  grey: { bg: sq.grey, fg: sq.text },
  green: { bg: sq.greenTint, fg: sq.green },
  amber: { bg: sq.amberTint, fg: sq.amber },
  red: { bg: sq.redTint, fg: sq.red },
};
export function Pill({ label, tone = 'grey', icon }: { label: string; tone?: Tone; icon?: keyof typeof Ionicons.glyphMap }) {
  const t = TONE[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      {icon ? <Ionicons name={icon} size={11} color={t.fg} /> : null}
      <T size={11.5} w={800} color={t.fg}>
        {label}
      </T>
    </View>
  );
}

type BtnKind = 'primary' | 'navy' | 'outline' | 'danger' | 'ghost';
export function Btn({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  busy,
  small,
  flex,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  kind?: BtnKind;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  flex?: boolean;
  accessibilityLabel?: string;
}) {
  const bg = kind === 'primary' ? sq.lime : kind === 'navy' ? sq.navy : kind === 'danger' ? sq.redTint : kind === 'ghost' ? 'transparent' : sq.white;
  const fg = kind === 'primary' ? sq.navy : kind === 'navy' ? sq.white : kind === 'danger' ? sq.red : sq.text;
  return (
    <Pressable
      onPress={() => {
        select();
        onPress();
      }}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        flex && styles.flex,
        {
          backgroundColor: bg,
          borderColor: kind === 'outline' ? sq.border : bg,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Ionicons name={icon} size={small ? 14 : 16} color={fg} /> : null}
      <T size={small ? 12.5 : 14} w={800} color={fg} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.92 }]}>
      {children}
    </Pressable>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.stat}>
      <T size={20} w={900} color={sq.text} style={{ fontFamily: fontFamily.displayBlack }}>
        {value}
      </T>
      <T size={11} w={700} color={sq.muted} upper em={0.06}>
        {label}
      </T>
    </View>
  );
}

export function SectionLabel({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <H size={17}>{children}</H>
      {right}
    </View>
  );
}

/** A pick-one sheet (filters, positions, roles). */
export function OptionSheet<V>({
  visible,
  title,
  options,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: { label: string; v: V; hint?: string }[];
  value: V;
  onPick: (v: V) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <ScrollView style={styles.sheetList}>
        {options.map((o) => {
          const on = o.v === value;
          return (
            <Pressable
              key={String(o.label)}
              onPress={() => {
                select();
                onPick(o.v);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.option, on && styles.optionOn]}
            >
              <View style={styles.flex}>
                <T size={15} w={on ? 800 : 600} color={sq.text}>
                  {o.label}
                </T>
                {o.hint ? (
                  <T size={12.5} color={sq.muted}>
                    {o.hint}
                  </T>
                ) : null}
              </View>
              {on ? <Ionicons name="checkmark-circle" size={20} color={sq.navy} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

export function Toggle({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        select();
        onChange(!value);
      }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={[styles.toggleRow, disabled && { opacity: 0.5 }]}
    >
      <View style={styles.flex}>
        <T size={14.5} w={700} color={sq.text}>
          {label}
        </T>
        {hint ? (
          <T size={12.5} color={sq.muted} lh={17}>
            {hint}
          </T>
        ) : null}
      </View>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={sq.navy} />
    </View>
  );
}

export function ErrorNote({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={styles.note} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={18} color={sq.red} />
      <T size={13.5} w={600} color={sq.text} style={styles.flex}>
        {text}
      </T>
      {onRetry ? <Btn small kind="navy" label="Try again" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyNote({ title, body, action, onAction }: { title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.empty}>
      <T size={15} w={800} color={sq.text} align="center">
        {title}
      </T>
      {body ? (
        <T size={13} color={sq.muted} align="center" lh={18}>
          {body}
        </T>
      ) : null}
      {action && onAction ? <Btn label={action} onPress={onAction} small /> : null}
    </View>
  );
}

export const locationLine = (l: { city: string; district: string }) => (l.city === l.district ? l.city : `${l.city}, ${l.district}`);
export const timeAgo = (iso: string) => {
  const d = Math.max(0, Date.now() - Date.parse(iso));
  const h = Math.floor(d / 3_600_000);
  if (h < 1) return 'Active now';
  if (h < 24) return `Active ${h} h ago`;
  const days = Math.floor(h / 24);
  return days === 1 ? 'Active yesterday' : `Active ${days} days ago`;
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingBottom: 18,
    backgroundColor: sq.white,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    boxShadow: '0px 6px 18px rgba(10,20,51,0.06)',
  },
  subTabs: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, boxShadow: 'none' },
  xbtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ECEFF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { gap: 8 },
  chip: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    justifyContent: 'center',
    backgroundColor: sq.white,
    borderWidth: 1.5,
    borderColor: '#E1E6F0',
  },
  chipOn: { backgroundColor: sq.navy, borderColor: sq.navy },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 26,
    backgroundColor: sq.white,
    borderWidth: 1,
    borderColor: '#E1E6F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 15,
    color: '#0B1C46',
    paddingVertical: 8,
    outlineWidth: 0,
  },
  filterBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: sq.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    backgroundColor: sq.lime,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#F3F5FA',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: sq.border,
  },
  menuValue: { maxWidth: '50%' },
  menuFoot: { flexDirection: 'row', gap: 10, marginTop: 16, paddingBottom: 8 },
  header: {
    backgroundColor: sq.navy,
    paddingHorizontal: 18,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerRight: { flexDirection: 'row', gap: 8 },
  round: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: sq.white12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  round0: { width: 42, height: 42 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: sq.lime,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  kicker: { marginBottom: 2 },
  crest: { alignItems: 'center', justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 22,
    borderRadius: 11,
    alignSelf: 'flex-start',
  },
  btn: {
    minHeight: 44,
    borderRadius: sq.radius,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnSmall: { minHeight: 36, paddingHorizontal: 10 },
  card: {
    backgroundColor: sq.card,
    borderRadius: sq.radius,
    padding: 14,
    boxShadow: sq.shadow,
    borderWidth: 1,
    borderColor: sq.border,
  },
  stat: { alignItems: 'center', flex: 1, gap: 2 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
  },
  sheetList: { maxHeight: 420 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: sq.radius,
  },
  optionOn: { backgroundColor: sq.page },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  track: {
    width: 46,
    height: 28,
    borderRadius: 14,
    backgroundColor: sq.border,
    padding: 3,
  },
  trackOn: { backgroundColor: sq.navy },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: sq.white },
  knobOn: { transform: [{ translateX: 18 }], backgroundColor: sq.lime },
  loading: { paddingVertical: 40, alignItems: 'center' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: sq.radius,
    backgroundColor: sq.redTint,
    marginVertical: 8,
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
    paddingHorizontal: 16,
    backgroundColor: sq.card,
    borderRadius: sq.radius,
    borderWidth: 1,
    borderColor: sq.border,
    borderStyle: 'dashed',
  },
});
