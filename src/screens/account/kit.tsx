import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { forwardRef, useCallback, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { savedWhen } from '@/account/format';
import { useT } from '@/i18n';
import type { SessionUser } from '@/services/auth.model';
import { useSession } from '@/state/session';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { ShareIcon } from './ShareIcon';

/** Shared parts of the My Account child pages (board "Account" child boards). */

type Icon = ComponentProps<typeof Ionicons>['name'];
export type RNView = ComponentRef<typeof View>;

/** Screen-reader focus back to the control that opened a pop-up (after it has closed). */
export const focusBack = (ref: React.RefObject<RNView | null>) =>
  setTimeout(() => {
    const el = ref.current;
    if (!el) return;
    if (Platform.OS === 'web') {
      (el as unknown as { focus?: () => void }).focus?.();
      return;
    }
    const node = findNodeHandle(el);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, 350);

export const goBackToAccount = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

// ---------- Loading with the last saved copy ----------
const pageCache = (key: string) => `mm.accountpage.v2:${key}`;
export type PageLoad<T> = { data: T | null; stale: boolean; /** When the copy shown offline was saved. */ savedAt?: number; failed: 'offline' | 'error' | null; reload: () => Promise<void>; refreshing: boolean; refresh: () => Promise<void> };

/** Loads on focus; keeps the last good answer on the phone and shows it (marked stale) when offline. */
/** `depKey`: reload when it changes (for example the user's name after an edit). */
export function usePageLoad<T>(key: string, loader: () => Promise<T>, depKey = ''): PageLoad<T> {
  const [data, setData] = useState<T | null>(null);
  const [stale, setStale] = useState(false);
  const [savedAt, setSavedAt] = useState<number | undefined>();
  const [failed, setFailed] = useState<'offline' | 'error' | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const reload = useCallback(async () => {
    setFailed(null);
    try {
      const d = await loader();
      setData(d);
      setStale(false);
      AsyncStorage.setItem(pageCache(key), JSON.stringify({ at: Date.now(), data: d })).catch(() => {});
    } catch (e) {
      const offline = e instanceof Error && e.name === 'OfflineError';
      if (offline) {
        const raw = await AsyncStorage.getItem(pageCache(key)).catch(() => null);
        if (raw) {
          const saved = JSON.parse(raw) as { at: number; data: T };
          setData(saved.data);
          setSavedAt(saved.at);
          setStale(true);
          return;
        }
      }
      setFailed(offline ? 'offline' : 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, depKey]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const refresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };
  return { data, stale, savedAt, failed, reload, refreshing, refresh };
}

// ---------- Page ----------
/** White → #EEF2F8 page, navy round back button, 25 pt title, 14 pt gutter. */
export function AccountPage({
  title,
  children,
  load,
  skeleton,
  right,
  footer,
  backA11y,
}: {
  title: string;
  /** Default "Back to My Account". */
  backA11y?: string;
  children?: ReactNode;
  /** When given: skeleton while loading, error + Retry, offline note over the last saved copy. */
  load?: Pick<PageLoad<unknown>, 'data' | 'stale' | 'savedAt' | 'failed' | 'reload' | 'refreshing' | 'refresh'>;
  skeleton?: ReactNode;
  right?: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const dockSpace = useTabBarSpace();
  const body = !load ? children : load.data !== null ? children : load.failed ? <LoadError kind={load.failed} onRetry={load.reload} /> : (skeleton ?? <ListSkeleton />);
  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="acpage" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={ac.pageTop} />
              <Stop offset="1" stopColor={ac.pageBottom} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill="url(#acpage)" />
        </Svg>
      </View>
      <View style={[st.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={goBackToAccount} accessibilityRole="button" accessibilityLabel={backA11y ?? t('account.back')} hitSlop={4} style={st.back}>
          <Ionicons name="chevron-back" size={22} color={ac.white} />
        </Pressable>
        <AT size={25} w={800} lh={1.2} accessibilityRole="header" style={st.flex} numberOfLines={2}>
          {title}
        </AT>
        {right}
      </View>
      <ScrollView
        contentContainerStyle={[st.body, { paddingBottom: dockSpace + 8 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={load ? <RefreshControl refreshing={load.refreshing} onRefresh={load.refresh} /> : undefined}
      >
        {load?.stale ? <OfflineNote savedAt={load.savedAt} /> : null}
        {body}
      </ScrollView>
      {footer}
      <AppDock />
    </View>
  );
}

export function OfflineNote({ savedAt }: { savedAt?: number }) {
  const { t, dict } = useT();
  const text = savedAt ? t('account.offlineAt', { when: savedWhen(dict.account, savedAt) }) : t('account.offlineSaved');
  return (
    <View style={st.offline} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={18} color={ac.navy} />
      <AT size={13} w={600} style={st.flex}>
        {text}
      </AT>
    </View>
  );
}

export function LoadError({ kind, onRetry }: { kind: 'offline' | 'error'; onRetry: () => void }) {
  const { t } = useT();
  return (
    <View style={st.err} accessibilityRole="alert">
      <Ionicons name={kind === 'offline' ? 'cloud-offline-outline' : 'alert-circle-outline'} size={32} color={ac.navy} />
      <AT size={16} w={700} style={st.center}>
        {kind === 'offline' ? t('account.offlineNone') : t('account.pageError')}
      </AT>
      <Btn label={t('account.retry')} onPress={onRetry} />
    </View>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonGroup style={st.skel}>
      <Skeleton width="45%" height={18} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} width="100%" height={i === 0 ? 120 : 64} r={20} />
      ))}
    </SkeletonGroup>
  );
}

// ---------- Blocks ----------
export function SectionHead({ title, right, sub }: { title: string; right?: ReactNode; sub?: string }) {
  return (
    <View style={st.sectionHead}>
      <View style={st.flex}>
        <AT size={18} w={800} lh={1.25} accessibilityRole="header">
          {title}
        </AT>
        {sub ? (
          <AT size={13} color={ac.text2} lh={1.3}>
            {sub}
          </AT>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style, pad }: { children: ReactNode; style?: StyleProp<ViewStyle>; pad?: boolean }) {
  return <View style={[st.card, pad && st.cardPad, style]}>{children}</View>;
}

/** Hairline between rows inside a card. */
export const Divider = () => <View style={st.divider} />;

/** Label (118 pt, grey) and value (bold). Private values carry a lock and say "Private" to screen readers. */
export function KVRow({ label, value, locked, muted, last }: { label: string; value: string; locked?: boolean; muted?: boolean; last?: boolean }) {
  const { t } = useT();
  return (
    <>
      <View style={st.kv} accessible accessibilityLabel={`${label}: ${value}${locked ? `. ${t('account.privateA11y')}` : ''}`}>
        <AT size={14} color={ac.text2} style={st.kvLabel}>
          {label}
        </AT>
        <AT size={15} w={700} color={muted ? ac.text2 : ac.navy} lh={1.3} style={st.flex}>
          {value}
        </AT>
        {locked ? <Ionicons name="lock-closed" size={15} color={ac.icon} /> : null}
      </View>
      {last ? null : <Divider />}
    </>
  );
}

/** Row that opens something: icon tile, title, optional sub, right content (defaults to a chevron). */
export const LinkRow = forwardRef<
  RNView,
  { icon?: Icon; title: string; sub?: string; right?: ReactNode; onPress?: () => void; last?: boolean; a11y?: string; danger?: boolean; disabled?: boolean }
>(function LinkRow({ icon, title, sub, right, onPress, last, a11y, danger, disabled }, ref) {
  return (
    <>
      <Pressable
        ref={ref}
        onPress={onPress}
        disabled={disabled || !onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={a11y ?? [title, sub].filter(Boolean).join('. ')}
        style={({ pressed }) => [st.link, pressed && st.pressed]}
      >
        {icon ? (
          <View style={[st.linkIcon, danger && { backgroundColor: ac.redTint }]}>
            <Ionicons name={icon} size={19} color={danger ? ac.red : ac.navy} />
          </View>
        ) : null}
        <View style={st.flex}>
          <AT size={15} w={700} color={danger ? ac.red : ac.navy} lh={1.25}>
            {title}
          </AT>
          {sub ? (
            <AT size={13} color={ac.text2} lh={1.3}>
              {sub}
            </AT>
          ) : null}
        </View>
        {right !== undefined ? right : onPress ? <Ionicons name="chevron-forward" size={18} color={ac.icon} /> : null}
      </Pressable>
      {last ? null : <Divider />}
    </>
  );
});

/** 48 × 28 switch: on = lime track, navy knob; off = grey track, white knob. The whole row is the control. */
export function SwitchRow({
  title,
  sub,
  value,
  onChange,
  last,
  disabled,
}: {
  title: string;
  sub?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
  disabled?: boolean;
}) {
  return (
    <>
      <Pressable
        onPress={() => onChange(!value)}
        disabled={disabled}
        accessibilityRole="switch"
        aria-checked={value}
        accessibilityLabel={[title, sub].filter(Boolean).join('. ')}
        style={[st.switchRow, disabled && st.dim]}
      >
        <View style={st.flex}>
          <AT size={15} w={700} lh={1.25}>
            {title}
          </AT>
          {sub ? (
            <AT size={13} color={ac.text2} lh={1.3}>
              {sub}
            </AT>
          ) : null}
        </View>
        <View style={[st.track, { backgroundColor: value ? ac.lime : '#C6CEE6' }]}>
          <View style={[st.knob, { backgroundColor: value ? ac.navy : ac.white, alignSelf: value ? 'flex-end' : 'flex-start' }]} />
        </View>
      </Pressable>
      {last ? null : <Divider />}
    </>
  );
}

/** Tab chips (44 pt): selected navy with white text, others white with a border. */
export function TabChips<K extends string>({
  tabs,
  value,
  onChange,
  gutter = 14,
}: {
  tabs: { key: K; label: string; count?: number }[];
  value: K;
  onChange: (k: K) => void;
  /** The page's side padding: the chips scroll edge to edge. */
  gutter?: number;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[st.tabs, { paddingHorizontal: gutter }]}
      accessibilityRole="tablist"
      style={[st.tabsWrap, { marginHorizontal: -gutter }]}
    >
      {tabs.map((tb) => {
        const on = tb.key === value;
        const text = tb.count !== undefined ? `${tb.label} ${tb.count}` : tb.label;
        return (
          <Pressable key={tb.key} onPress={() => onChange(tb.key)} accessibilityRole="tab" aria-selected={on} accessibilityLabel={text} style={[st.tab, on ? st.tabOn : st.tabOff]}>
            <AT size={14} w={700} color={on ? ac.white : ac.navy}>
              {text}
            </AT>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type BtnKind = 'navy' | 'lime' | 'outline' | 'red' | 'tint';
const BTN: Record<BtnKind, { bg: string; fg: string; border?: string }> = {
  navy: { bg: ac.navy, fg: ac.white },
  lime: { bg: ac.lime, fg: ac.navy },
  outline: { bg: 'transparent', fg: ac.navy, border: ac.navy },
  red: { bg: ac.red, fg: ac.white },
  tint: { bg: ac.tint, fg: ac.navy },
};
export const Btn = forwardRef<
  RNView,
  {
    label: string;
    onPress: () => void;
    kind?: BtnKind;
    small?: boolean;
    disabled?: boolean;
    busy?: boolean;
    icon?: Icon;
    style?: StyleProp<ViewStyle>;
    a11y?: string;
    outlineColor?: string;
    iconColor?: string;
  }
>(function Btn({ label, onPress, kind = 'navy', small, disabled, busy, icon, style, a11y, outlineColor, iconColor }, ref) {
  const c = BTN[kind];
  const border = outlineColor ?? c.border;
  const fg = kind === 'outline' && outlineColor ? outlineColor : c.fg;
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      aria-disabled={disabled || busy}
      style={({ pressed }) => [
        st.btn,
        small && st.btnSmall,
        { backgroundColor: c.bg },
        border ? { borderWidth: 1.5, borderColor: border } : null,
        (disabled || busy) && st.dim,
        pressed && st.pressed,
        style,
      ]}
    >
      {icon === 'share' ? <ShareIcon size={small ? 16 : 18} color={iconColor ?? fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={iconColor ?? fg} /> : null}
      <AT size={small ? 14 : 15} w={700} color={fg} numberOfLines={1}>
        {label}
      </AT>
    </Pressable>
  );
});

export type PillKind = 'verified' | 'approved' | 'pending' | 'review' | 'bad' | 'muted' | 'done' | 'todo' | 'lime';
/** Status pill: lime = good, tint = waiting or neutral, navy = finished, red = rejected or failed. Always with a word. */
export function Pill({ kind, label }: { kind: PillKind; label: string }) {
  const s =
    kind === 'verified' || kind === 'approved' || kind === 'lime'
      ? { bg: ac.lime, fg: ac.navy }
      : kind === 'bad'
        ? { bg: ac.redTint, fg: ac.red }
        : kind === 'todo' || kind === 'done'
          ? { bg: ac.navy, fg: ac.white }
          : { bg: ac.tint, fg: ac.navy };
  return (
    <View style={[st.pill, { backgroundColor: s.bg }]}>
      {kind === 'verified' || kind === 'approved' ? <Ionicons name="checkmark" size={13} color={ac.navy} /> : null}
      <AT size={12} w={700} color={s.fg}>
        {label}
      </AT>
    </View>
  );
}

/** 20 pt lime circle with a navy check. */
export const VerifiedDot = () => (
  <View style={st.vdot} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Ionicons name="checkmark" size={13} color={ac.navy} />
  </View>
);

/** Empty state inside a page: icon, title, sub, optional action. */
export function EmptyBlock({ icon, title, sub, action, onAction }: { icon: Icon; title: string; sub?: string; action?: string; onAction?: () => void }) {
  return (
    <Card pad style={st.empty}>
      <View style={st.emptyIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name={icon} size={24} color={ac.navy} />
      </View>
      <AT size={16} w={800} style={st.center}>
        {title}
      </AT>
      {sub ? (
        <AT size={14} color={ac.text2} lh={1.35} style={st.center}>
          {sub}
        </AT>
      ) : null}
      {action && onAction ? <Btn label={action} onPress={onAction} small style={st.mt8} /> : null}
    </Card>
  );
}

/** Keeps a ref per opener so a closed pop-up can hand focus back. */
export function usePopup<K extends string>(first: K | null = null) {
  const [open, setOpen] = useState<K | null>(first);
  const refs = useRef<Partial<Record<K, RNView | null>>>({});
  const opener = (k: K) => (el: RNView | null) => {
    refs.current[k] = el;
  };
  const close = () => {
    const k = open;
    setOpen(null);
    if (k) focusBack({ current: refs.current[k] ?? null });
  };
  return { open, setOpen, close, opener };
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: ac.pageBottom },
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  mt8: { marginTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingBottom: 6 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 14, paddingTop: 10, gap: 10 },
  offline: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: ac.tint },
  err: { alignItems: 'center', gap: 12, paddingVertical: 48, paddingHorizontal: 20 },
  skel: { gap: 10 },
  sectionHead: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  card: { backgroundColor: ac.white, borderRadius: 20, borderWidth: 1, borderColor: ac.border, paddingHorizontal: 14, boxShadow: ac.card },
  cardPad: { paddingVertical: 14 },
  divider: { height: 1, backgroundColor: ac.border },
  kv: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  kvLabel: { width: 118 },
  link: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  linkIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  switchRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11 },
  dim: { opacity: 0.45 },
  tabsWrap: { flexGrow: 0, flexShrink: 0 },
  tabs: { gap: 8 },
  tab: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: ac.navy },
  tabOff: { backgroundColor: ac.white, borderWidth: 1, borderColor: ac.border },
  btn: { minHeight: 46, borderRadius: 23, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnSmall: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 },
  vdot: { width: 20, height: 20, borderRadius: 10, backgroundColor: ac.lime, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 24 },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});

/** Route wrapper: My Account child pages are for signed-in players; guests go back to Profile. */
export function withUser(Screen: (p: { user: SessionUser }) => ReactNode) {
  return function SignedInPage() {
    const { user, hydrated, isGuest } = useSession();
    if (!hydrated) return null;
    if (!user || isGuest) return <Redirect href="/profile" />;
    return <Screen user={user} />;
  };
}
