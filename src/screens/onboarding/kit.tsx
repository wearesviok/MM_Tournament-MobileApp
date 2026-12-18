import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeInUp, FadeOutUp, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { PickleballGlyph } from '@/components/ui/SportIcon';
import type { CatalogIcon } from '@/data/sportsCatalog';
import { useFontsReady } from '@/state/fontsReady';
import { useOnboarding } from '@/state/onboarding';
import { fontFamily, ob } from '@/theme';

/** Barlow stands in for the spec's Montserrat (headings) and Inter (body): the app's fonts. */
const FAMILY: Record<number, string> = {
  400: fontFamily.body,
  500: fontFamily.bodyMedium,
  600: fontFamily.bodySemiBold,
  700: fontFamily.bodyBold,
  800: fontFamily.bodyHeavy,
  900: fontFamily.bodyBlack,
};

export type TProps = TextProps & {
  size: number;
  w?: 400 | 500 | 600 | 700 | 800 | 900;
  color?: string;
  lh?: number;
  /** Letter spacing in em (e.g. 0.32 for ".32em"). */
  em?: number;
  upper?: boolean;
  align?: TextStyle['textAlign'];
};

/** Onboarding text: size / weight / colour / tracking straight from the spec. */
export function T({ size, w = 400, color = ob.white, lh, em, upper, align, style, ...rest }: TProps) {
  const ready = useFontsReady();
  return (
    <RNText
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[
        { fontSize: size, color, fontFamily: ready ? FAMILY[w] : undefined, fontWeight: ready ? undefined : w >= 700 ? '700' : '400' },
        lh !== undefined && { lineHeight: lh },
        em !== undefined && { letterSpacing: em * size },
        upper && { textTransform: 'uppercase' },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}

/** Press scale feedback (spring). Disabled = 35% opacity and not tappable. */
export function PressScale({
  scale = 0.94,
  disabled,
  style,
  wrapStyle,
  children,
  ...rest
}: PressableProps & { scale?: number; style?: StyleProp<ViewStyle>; wrapStyle?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View style={[wrapStyle, a, disabled && styles.disabled]}>
      <Pressable
        {...rest}
        disabled={disabled}
        accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
        onPressIn={(e) => {
          if (!reduced) s.set(withSpring(scale, { damping: 20, stiffness: 420 }));
          rest.onPressIn?.(e);
        }}
        onPressOut={(e) => {
          s.set(withSpring(1, { damping: 13, stiffness: 260 }));
          rest.onPressOut?.(e);
        }}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** Ink long arrow (56×24, stroke 3) for the lime CTA. */
export function LongArrow({ color = ob.ink }: { color?: string }) {
  return (
    <Svg width={56} height={24} viewBox="0 0 56 24">
      <Path d="M2 12h50M42 3l10 9-10 9" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** Soft neumorphic shadow for the lime arrow on light (white) pages. */
const SOFT_LIGHT = '6px 6px 14px rgba(150,163,190,0.55), -6px -6px 14px #FFFFFF';
export type CtaTone = 'dark' | 'light';

/** 120×66 lime arrow button. `tone="light"` adds the soft shadow used on white pages. */
export function ArrowButton({ onPress, disabled, label, tone = 'dark' }: { onPress: () => void; disabled?: boolean; label: string; tone?: CtaTone }) {
  return (
    <PressScale onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={[styles.arrowBtn, tone === 'light' && styles.arrowLight]}>
      <LongArrow />
    </PressScale>
  );
}

/**
 * Bottom CTA row: tracked uppercase label on the left, lime arrow button on the right. The label never pushes the
 * button: it shrinks and truncates to one line. `tone="light"` (white pages): navy 12 / 800 label, letter-spacing 1.5,
 * and the arrow's soft shadow. The default keeps the onboarding look. `a11yLabel` overrides the button's label.
 */
export function CtaRow({ label, onPress, disabled, tone = 'dark', a11yLabel }: { label: string; onPress: () => void; disabled?: boolean; tone?: CtaTone; a11yLabel?: string }) {
  const light = tone === 'light';
  return (
    <View style={styles.ctaRow}>
      <T
        size={light ? 12 : 12.5}
        w={800}
        em={light ? 1.5 / 12 : 0.2}
        upper
        color={light ? '#071B49' : undefined}
        numberOfLines={1}
        style={[styles.ctaLabel, disabled ? styles.dim : undefined]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {label}
      </T>
      <ArrowButton onPress={onPress} disabled={disabled} label={a11yLabel ?? label} tone={tone} />
    </View>
  );
}

/** 40 pt translucent back circle (44 pt hit area). */
export function BackButton({ onPress }: { onPress?: () => void }) {
  return (
    <PressScale onPress={onPress ?? (() => router.back())} accessibilityRole="button" accessibilityLabel="Back" hitSlop={4} style={styles.back}>
      <Ionicons name="chevron-back" size={22} color={ob.white} />
    </PressScale>
  );
}

/** Three 4 pt segments (About you · Sports · Athlete); `filled` of them lime. */
export function Progress({ filled }: { filled: 1 | 2 | 3 }) {
  return (
    <View style={styles.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 3, now: filled }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.seg, { backgroundColor: i < filled ? ob.lime : ob.white20 }]} />
      ))}
    </View>
  );
}

export function Kicker({ children }: { children: string }) {
  return (
    <T size={11} w={800} em={0.24} color={ob.white60} upper>
      {children}
    </T>
  );
}

export function Title({ children, size = 32 }: { children: string; size?: number }) {
  return (
    <T size={size} w={900} lh={size * 1.08} accessibilityRole="header" style={styles.title}>
      {children}
    </T>
  );
}

export function Sub({ children }: { children: ReactNode }) {
  return (
    <T size={15} color={ob.white72} lh={21} style={styles.sub}>
      {children}
    </T>
  );
}

/** Uppercase field label. */
export function FieldLabel({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.labelRow}>
      <T size={11} w={800} em={0.2} color={ob.white60} upper>
        {children}
      </T>
      {right}
    </View>
  );
}

/** Sport glyph from the catalog (pickleball is drawn). */
export function CatalogGlyph({ icon, size, color }: { icon: CatalogIcon; size: number; color: string }) {
  if (icon === 'pickleball') return <PickleballGlyph size={size} color={color} />;
  return <MaterialCommunityIcons name={icon} size={size} color={color} />;
}

/** Top-of-screen toast (deep pill, lime text), driven by the onboarding store. */
export function Toast() {
  const { toast } = useOnboarding();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(200)}
      pointerEvents="none"
      style={[styles.toastWrap, { top: insets.top + 10 }]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.toast}>
        <T size={14} w={800} color={ob.lime} numberOfLines={1}>
          {toast}
        </T>
      </View>
    </Animated.View>
  );
}

/**
 * Blue onboarding frame: safe areas, keyboard avoidance, a scrolling body and
 * a footer that stays above the keyboard. `header` sits above the body.
 */
export function Screen({
  header,
  children,
  footer,
  scroll = true,
  scrollRef,
}: {
  header?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  /** Lets a step scroll its own content (e.g. bring the next field into view after the keyboard closes). */
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}) {
  const insets = useSafeAreaInsets();
  const body = (
    <View style={styles.bodyInner}>
      {header}
      {children}
    </View>
  );
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.flex, { paddingTop: insets.top + 14 }]}>
          {scroll ? (
            <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {body}
            </ScrollView>
          ) : (
            body
          )}
          {footer && <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 18 }]}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export const SIDE = 22;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  bodyInner: { flexGrow: 1, paddingHorizontal: SIDE, paddingBottom: 16 },
  footer: { paddingHorizontal: SIDE, paddingTop: 10, gap: 18 },
  disabled: { opacity: 0.35 },
  dim: { opacity: 0.55 },
  arrowBtn: { width: 120, height: 66, borderRadius: 33, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  ctaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ctaLabel: { flexShrink: 1, marginRight: 12 },
  arrowLight: { boxShadow: SOFT_LIGHT },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: ob.white14, alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 4, borderRadius: 2 },
  title: { marginTop: 22 },
  sub: { marginTop: 10 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 50 },
  toast: { backgroundColor: ob.deep, borderRadius: 22, paddingHorizontal: 18, height: 44, justifyContent: 'center', maxWidth: '90%' },
});
