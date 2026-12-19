import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { router, usePathname } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { FEATURES } from '@/config/features';
import { useScrollUnder } from '@/components/ui/useScrollUnder';
import { useT, type TKey } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { MINI_HEIGHT, openFromDock, useMini, useMiniTucked } from '@/state/miniPlayer';
import type { SessionUser } from '@/services/auth.model';
import { DOUBLE_TAP_MS, isDoubleTap, scrollToTop } from '@/state/scrollTop';
import { useSession } from '@/state/session';
import { colors } from '@/theme';
import { dockSection } from './dockSection';
import { MyAvatar } from './MyAvatar';
import { Text } from './Text';

type IconKind = 'home' | 'trophy' | 'swords' | 'play' | 'users' | 'badge';

/**
 * Four tabs in the main pill (Home → Tournament → Challenge → Highlights); Profile is the round
 * button on the right. Players (the `teams` route) is no longer in the dock but stays a working page.
 */
export const TABS: Record<string, { label: TKey; icon: IconKind }> = {
  index: { label: 'tabs.home', icon: 'home' },
  tournaments: { label: 'tabs.tournaments', icon: 'trophy' },
  challenges: { label: 'tabs.challenge', icon: 'swords' },
  highlights: { label: 'tabs.highlights', icon: 'play' },
};
/** The buttons shown: a tab whose page isn't built yet stays out of the bar. */
export const DOCK_TABS = Object.keys(TABS).filter((name) => name !== 'highlights' || FEATURES.highlights);
const PASSPORT = 'passport';

/** Height of the pill and the Passport circle. */
export const DOCK_HEIGHT = 64;
// Four tabs + the Profile circle.
const GAP = 10; // pill ↔ circle
const PILL_PAD = 7;
const CAPSULE_H = 48;
const CAP_PAD = 14;
const CAP_PAD_MIN = 12;
const ICON = 27;
const ICON_ACTIVE = 24;
const LABEL_GAP = 6;
const MIN_TAB = 48; // minimum touch target per tab
const MAX_TAB = 58;
const DURATION = 220;
const EASE = Easing.out(Easing.cubic);

/** Distance from the screen bottom: inset + 8, at least 12. */
function dockOffset(bottomInset: number) {
  return Math.max(bottomInset + 8, 12);
}

/** Where the dock ends, measured from the bottom: dock (64) + bottom offset + 12. */
export function useDockTop(): number {
  const { bottom } = useSafeAreaInsets();
  return DOCK_HEIGHT + dockOffset(bottom) + 12;
}
/** Bottom padding for every scroll screen, so the last content can be scrolled clear of the dock and the small video above it. */
export function useTabBarSpace(): number {
  const top = useDockTop();
  const mini = useMini();
  const tucked = useMiniTucked();
  return top + (mini && !tucked ? MINI_HEIGHT + 20 : 0);
}

/** Outline icons, 1.75 stroke on a 24 grid. */
function DockIcon({ kind, size, color }: { kind: IconKind; size: number; color: string }) {
  // Challenge: the app's crossed-swords glyph (same as the Home Challenge card).
  if (kind === 'swords') return <MaterialCommunityIcons name="sword-cross" size={size - 1} color={color} />;
  const p = { stroke: color, strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'home' && (
        <>
          <Path d="M5 12H3l9-9 9 9h-2" {...p} />
          <Path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" {...p} />
          <Path d="M9 21v-6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6" {...p} />
        </>
      )}
      {kind === 'trophy' && (
        <>
          <Path d="M8 21h8M12 17v4M7 4h10" {...p} />
          <Path d="M17 4v8a5 5 0 0 1-10 0V4" {...p} />
          <Path d="M7 6H5a2 2 0 0 0 0 4h2M17 6h2a2 2 0 0 1 0 4h-2" {...p} />
        </>
      )}
      {kind === 'play' && <Path d="M7 4v16l13-8z" {...p} />}
      {kind === 'users' && (
        <>
          <Circle cx="9" cy="7" r="4" {...p} />
          <Path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" {...p} />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85" {...p} />
        </>
      )}
      {kind === 'badge' && (
        <>
          <Rect x="5" y="3" width="14" height="18" rx="2" {...p} />
          <Circle cx="12" cy="11" r="2.5" {...p} />
          <Path d="M10 6h4M9 17h6" {...p} />
        </>
      )}
    </Svg>
  );
}

/** Frosted surface: blur + white overlay on iOS, solid white elsewhere. Hairline border + soft ink shadow. */
function Glass({ style, children }: { style: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <View style={[styles.glass, style]}>
      <View style={[StyleSheet.absoluteFill, styles.glassClip]} pointerEvents="none">
        {Platform.OS === 'ios' ? (
          <>
            <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassOverlay }]} />
          </>
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassSolid }]} />
        )}
      </View>
      {children}
    </View>
  );
}

export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const a = Keyboard.addListener(show, () => setOpen(true));
    const b = Keyboard.addListener(hide, () => setOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return open;
}

/** Press feedback: 0.94 on press-in, spring back. */
function usePressScale() {
  const s = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return {
    style,
    onPressIn: () => {
      s.set(withSpring(0.94, { damping: 20, stiffness: 400 }));
    },
    onPressOut: () => {
      s.set(withSpring(1, { damping: 14, stiffness: 260 }));
    },
  };
}

/**
 * "Split dock": a glass pill with Home / Tournament / Challenge / Highlights (when on)
 * (inactive = ink icon only; active = expanding Maidaan Blue capsule with a
 * lime icon + white label) and a separate glass circle for Profile / Passport (initials,
 * photo or a badge icon for guests). Hides with the keyboard.
 */
function DockBar({
  active,
  profileOn,
  profileLabel,
  onTab,
  onTabLongPress,
  onProfile,
  onDouble,
}: {
  /** The tab to light up, if any (a key of TABS). */
  active: string | null;
  profileOn: boolean;
  profileLabel: string;
  onTab: (name: string) => void;
  onTabLongPress?: (name: string) => void;
  onProfile: () => void;
  /** A double tap took that page to its top. */
  onDouble?: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { t } = useT();
  const reduced = useReducedMotion();
  const { user, isGuest } = useSession();
  const kbOpen = useKeyboardOpen();
  const under = useScrollUnder();

  const tabs = DOCK_TABS;

  // Natural width of each active label, measured off-screen so it is never truncated.
  const [labelW, setLabelW] = useState<number[]>(() => tabs.map(() => 0));
  // Fit-content pill, capped so pill + gap + circle ≤ screen − 24.
  const maxPillInner = screenW - 24 - GAP - DOCK_HEIGHT - PILL_PAD * 2;
  // Very narrow phones (~320 pt): a label that can't fit even with 8 pt side margins is dropped,
  // and the active tab is shown as the blue capsule + lime icon (its label stays the a11y name).
  // Margins shrink to 6 pt and the capsule padding to 12 pt before a label is dropped (keeps "Tournaments" on 375 pt phones).
  const hardInner = screenW - 12 - GAP - DOCK_HEIGHT - PILL_PAD * 2;
  const fits = (i: number, pad: number) => pad * 2 + ICON + LABEL_GAP + (labelW[i] || 64) + (tabs.length - 1) * MIN_TAB <= hardInner;
  const capPad = (i: number) => (fits(i, CAP_PAD) ? CAP_PAD : CAP_PAD_MIN);
  const showLabel = (i: number) => fits(i, CAP_PAD_MIN);
  const activeW = (i: number) => capPad(i) * 2 + ICON + (showLabel(i) ? LABEL_GAP + (labelW[i] || 64) : 0);
  const widest = Math.max(...tabs.map((_, i) => activeW(i)));
  // Spaced for the full set of tabs, so the icons keep their spacing while one is hidden.
  const inactiveW = Math.max(MIN_TAB, Math.min(MAX_TAB, Math.floor((maxPillInner - widest) / (Object.keys(TABS).length - 1))));

  const hidden = useSharedValue(0);
  useEffect(() => {
    hidden.value = withTiming(kbOpen ? 1 : 0, { duration: reduced ? 0 : 180, easing: EASE });
  }, [kbOpen, hidden, reduced]);
  const hideStyle = useAnimatedStyle(() => ({ opacity: 1 - hidden.value, transform: [{ translateY: hidden.value * (DOCK_HEIGHT + 24) }] }));

  const tick = (on: boolean) => {
    if (!on && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  /** Second quick tap on a button: its page goes to the top. Otherwise the button's own action. */
  const tap = (name: string, act: () => void) => {
    if (isDoubleTap(name) && scrollToTop(name)) onDouble?.();
    else act();
  };

  const measured = (i: number, w: number) => setLabelW((prev) => (prev[i] === w ? prev : tabs.map((_, j) => (j === i ? w : (prev[j] ?? 0)))));

  return (
    <Animated.View ref={under} pointerEvents={kbOpen ? 'none' : 'box-none'} style={[styles.wrap, { bottom: dockOffset(bottom) }, hideStyle]}>
      {/* Invisible copies of the labels, for their natural width. Keep them out of the tabs: inside one, the label is
          squeezed to the tab's width while the tab's width comes from the label, and the bar shakes without end.
          +1: the web reports a rounded width, which can cut the last letters. */}
      <View style={styles.measure} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        {tabs.map((name, i) => (
          <Text key={name} variant="v2DockActive" color="onBlue" onLayout={(e) => measured(i, Math.ceil(e.nativeEvent.layout.width) + 1)} maxFontSizeMultiplier={1}>
            {t(TABS[name]!.label)}
          </Text>
        ))}
      </View>
      <Glass style={styles.pill}>
        <View style={styles.row} accessibilityRole="tablist">
          {tabs.map((name, i) => {
            const cfg = TABS[name]!;
            const focused = name === active;
            return (
              <PillTab
                key={name}
                label={t(cfg.label)}
                icon={cfg.icon}
                focused={focused}
                inactiveW={inactiveW}
                activeW={activeW(i)}
                labelW={labelW[i] || 64}
                showLabel={showLabel(i)}
                reduced={reduced}
                onPress={() => {
                  tick(focused);
                  tap(name, () => onTab(name));
                }}
                onLongPress={() => onTabLongPress?.(name)}
              />
            );
          })}
        </View>
      </Glass>

      <PassportButton
        focused={profileOn}
        user={isGuest ? null : user}
        label={profileLabel}
        onPress={() => {
          tick(profileOn);
          tap('profile', onProfile);
        }}
      />
    </Animated.View>
  );
}

/** The dock of the tabs navigator. */
export function FloatingDockTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { t } = useT();
  const { isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const active = state.routes[state.index]?.name ?? null;
  // Highlights pressed while on its page opens the videos: wait, in case it is the first half of a double tap.
  const videos = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancelVideos = () => clearTimeout(videos.current);
  useEffect(() => () => clearTimeout(videos.current), []);
  const press = (name: string) => {
    cancelVideos();
    const key = state.routes.find((r) => r.name === name)?.key;
    if (!key) return;
    const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (name !== active && !event.defaultPrevented) navigateToTab(key);
    if (name === 'highlights' && !event.defaultPrevented) {
      if (name === active) videos.current = setTimeout(() => openFromDock(true), DOUBLE_TAP_MS);
      else openFromDock(false);
    }
  };
  return (
    <DockBar
      active={active}
      profileOn={active === PASSPORT}
      profileLabel={isGuest ? t('tabs.passportA11y') : t('account.dock.myAccount')}
      onTab={press}
      onTabLongPress={(name) => emitter.emit({ type: 'tabLongPress', target: state.routes.find((r) => r.name === name)?.key })}
      // My picture opens My Account; guests get the same sign-in sheet as everywhere else.
      onProfile={() => {
        cancelVideos();
        requireAuth('passport', () => router.navigate('/profile'));
      }}
      onDouble={cancelVideos}
    />
  );
}

/**
 * The same dock for pages outside the tabs (My Account, Notifications…). Put it last in the page and pad the scroll
 * content with useTabBarSpace(). Pages with their own fixed bottom button or message box don't have it.
 */
export function AppDock() {
  const { t } = useT();
  const { isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  // The page's own path: a page underneath must not change its highlight when another opens on top.
  const [path] = useState(usePathname());
  const section = dockSection(path);
  const inAccount = section === 'profile';
  const toAccount = inAccount || !isGuest;
  return (
    <DockBar
      active={section}
      profileOn={inAccount}
      profileLabel={toAccount ? t('account.dock.myAccount') : t('tabs.passportA11y')}
      onTab={(name) => {
        router.dismissTo(name === 'index' ? '/(tabs)' : `/(tabs)/${name as 'tournaments' | 'challenges' | 'highlights'}`);
        if (name === 'highlights') openFromDock(false);
      }}
      onProfile={() => {
        if (path === '/profile') return;
        if (toAccount) router.dismissTo('/profile');
        else requireAuth('passport', () => router.navigate('/profile'));
      }}
    />
  );
}

function PillTab({
  label,
  icon,
  focused,
  inactiveW,
  activeW,
  labelW,
  showLabel,
  reduced,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: IconKind;
  focused: boolean;
  inactiveW: number;
  activeW: number;
  labelW: number;
  showLabel: boolean;
  reduced: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const p = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(focused ? 1 : 0, { duration: reduced ? 0 : DURATION, easing: EASE });
  }, [focused, p, reduced]);
  const scale = usePressScale();

  const box = useAnimatedStyle(() => ({ width: inactiveW + p.value * (activeW - inactiveW) }));
  const capsule = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scaleX: 0.6 + 0.4 * p.value }] }));
  const labelBox = useAnimatedStyle(() => ({ width: showLabel ? p.value * (LABEL_GAP + labelW) : 0, opacity: p.value }));
  const inkIcon = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - p.value) }));
  const limeIcon = useAnimatedStyle(() => ({ opacity: p.value }));

  return (
    <Animated.View style={[styles.tab, box, scale.style]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={scale.onPressIn}
        onPressOut={scale.onPressOut}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: focused }}
        style={styles.press}
      >
        <Animated.View style={[styles.capsule, capsule]} />
        <View style={styles.content}>
          <View style={styles.iconBox}>
            <Animated.View style={[styles.iconLayer, inkIcon]}>
              <DockIcon kind={icon} size={ICON} color={colors.ink} />
            </Animated.View>
            <Animated.View style={[styles.iconLayer, limeIcon]}>
              <DockIcon kind={icon} size={ICON_ACTIVE} color={colors.lime} />
            </Animated.View>
          </View>
          <Animated.View style={[styles.labelBox, labelBox]}>
            <Text variant="v2DockActive" color="onBlue" numberOfLines={1} style={styles.label} maxFontSizeMultiplier={1}>
              {label}
            </Text>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function PassportButton({
  focused,
  user,
  label,
  onPress,
}: {
  focused: boolean;
  /** Null for guests. */
  user: SessionUser | null;
  label: string;
  onPress: () => void;
}) {
  const scale = usePressScale();
  return (
    <Animated.View style={scale.style}>
      <Glass style={styles.circle}>
        <Pressable
          onPress={onPress}
          onPressIn={scale.onPressIn}
          onPressOut={scale.onPressOut}
          accessibilityRole="tab"
          accessibilityLabel={label}
          accessibilityState={{ selected: focused }}
          style={styles.circlePress}
        >
          <View style={[styles.ring, focused && styles.ringOn]}>
            {!user ? (
              <DockIcon kind="badge" size={ICON} color={colors.ink} />
            ) : (
              <MyAvatar user={user} size={48} ring={null} />
            )}
          </View>
        </Pressable>
      </Glass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: GAP },
  glass: { borderWidth: 1, borderColor: colors.glassBorder, boxShadow: `0px 6px 16px ${colors.shadowDock}`, elevation: 8 },
  glassClip: { borderRadius: DOCK_HEIGHT / 2, overflow: 'hidden' },
  pill: { height: DOCK_HEIGHT, borderRadius: DOCK_HEIGHT / 2, paddingHorizontal: PILL_PAD, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', height: DOCK_HEIGHT - 2 },
  tab: { height: DOCK_HEIGHT - 2 },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  capsule: { position: 'absolute', left: 0, right: 0, height: CAPSULE_H, borderRadius: CAPSULE_H / 2, backgroundColor: colors.blue },
  content: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center' },
  iconLayer: { position: 'absolute' },
  labelBox: { overflow: 'hidden', flexDirection: 'row' },
  label: { marginLeft: LABEL_GAP },
  measure: { position: 'absolute', opacity: 0, left: 0, right: 0, top: 0, alignItems: 'flex-start', pointerEvents: 'none' },
  circle: { width: DOCK_HEIGHT, height: DOCK_HEIGHT, borderRadius: DOCK_HEIGHT / 2 },
  circlePress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // 2 pt ring, 2 pt offset around the 48 pt inner circle.
  ring: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: colors.transparent, alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderColor: colors.blue },
});
