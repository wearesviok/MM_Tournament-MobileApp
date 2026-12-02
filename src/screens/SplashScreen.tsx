import { StatusBar } from 'expo-status-bar';
import * as NativeSplash from 'expo-splash-screen';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { LOGO_ASPECT, LOGO_BAR, LOGO_MAIDAAN, LOGO_MERA, LOGO_SPOT, LOGO_VIEWBOX } from '@/components/brand/logoPaths';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { AthleteLoader } from './splash/AthleteLoader';
import { Streak } from './splash/Streak';
import { easeOutCubic, progress, SPLASH_COLORS, T } from './splash/timeline';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Pitch geometry (spec): boundary inset 20 px sides / 40 px top & bottom, r=4;
// penalty boxes 180×90; centre circle r=64.
const INSET_X = 20;
const INSET_Y = 40;
const CORNER = 4;
const BOX_W = 180;
const BOX_H = 90;
const CIRCLE_R = 64;
const LOADER = 112; // ≈18 mm on a ~160 dpi-equivalent phone; sits inside the r=64 circle
const NATIVE_LOGO_W = 140; // app.json splash imageWidth

export type SplashScreenProps = {
  /** True once fonts + saved session are loaded. */
  appReady: boolean;
  /** Called after the white fade-out completes. Navigate here. */
  onFinish: () => void;
};

/**
 * Screen 0: Splash, "the floodlights switch on".
 * Everything animates on the UI thread from a single clock (`t`).
 */
export function SplashScreen({ appReady, onFinish }: SplashScreenProps) {
  const { t: tr } = useT();
  const { width: W, height: H } = useWindowDimensions();
  const reduced = useReducedMotion();

  const t = useSharedValue(reduced ? T.TOTAL + T.trailFade : 0);
  const exit = useSharedValue(0);
  const [timelineDone, setTimelineDone] = useState(false);
  const [capReached, setCapReached] = useState(false);
  const exiting = useRef(false);

  /* ---------- geometry ---------- */
  const g = useMemo(() => {
    const cx = W / 2;
    const cy = H / 2;
    const L = INSET_X;
    const R = W - INSET_X;
    const Tp = INSET_Y;
    const B = H - INSET_Y;
    const c = CORNER;
    const sideLen = cy - Tp - c + (Math.PI * c) / 2 + (cx - L - c);
    const halfLen = cx - CIRCLE_R - L;
    const circleLen = 2 * Math.PI * CIRCLE_R;

    const logoW = Math.min(W * 0.52, 260);
    const logoH = logoW / LOGO_ASPECT;
    const loaderTop = cy - LOADER / 2;
    const taglineTop = loaderTop - 40 - 16; // 16 = tagline line height
    const logoTop = taglineTop - 16 - logoH;

    return {
      cx,
      cy,
      sideLen,
      halfLen,
      circleLen,
      logoW,
      logoH,
      logoTop,
      taglineTop,
      loaderTop,
      statusTop: loaderTop + LOADER + 24,
      pitch:
        // boundary
        `M${L + c} ${Tp}H${R - c}A${c} ${c} 0 0 1 ${R} ${Tp + c}V${B - c}A${c} ${c} 0 0 1 ${R - c} ${B}H${L + c}A${c} ${c} 0 0 1 ${L} ${B - c}V${Tp + c}A${c} ${c} 0 0 1 ${L + c} ${Tp}Z` +
        // halfway line, stopping at the centre circle
        `M${L} ${cy}H${cx - CIRCLE_R}M${cx + CIRCLE_R} ${cy}H${R}` +
        // centre circle
        `M${cx - CIRCLE_R} ${cy}A${CIRCLE_R} ${CIRCLE_R} 0 1 1 ${cx + CIRCLE_R} ${cy}A${CIRCLE_R} ${CIRCLE_R} 0 1 1 ${cx - CIRCLE_R} ${cy}`,
      boxTop: `M${cx - BOX_W / 2} ${Tp}V${Tp + BOX_H}H${cx + BOX_W / 2}V${Tp}`,
      boxBottom: `M${cx - BOX_W / 2} ${B}V${B - BOX_H}H${cx + BOX_W / 2}V${B}`,
      // 1. boundary streaks: from both ends of the halfway line to top/bottom centre
      leftUp: `M${L} ${cy}V${Tp + c}A${c} ${c} 0 0 1 ${L + c} ${Tp}H${cx}`,
      leftDown: `M${L} ${cy}V${B - c}A${c} ${c} 0 0 0 ${L + c} ${B}H${cx}`,
      rightUp: `M${R} ${cy}V${Tp + c}A${c} ${c} 0 0 0 ${R - c} ${Tp}H${cx}`,
      rightDown: `M${R} ${cy}V${B - c}A${c} ${c} 0 0 1 ${R - c} ${B}H${cx}`,
      // 3. halfway streaks: touchline → centre circle edge
      halfLeft: `M${L} ${cy}H${cx - CIRCLE_R}`,
      halfRight: `M${R} ${cy}H${cx + CIRCLE_R}`,
      // 4. circle streak: clockwise from 9 o'clock (where the left halfway streak arrives)
      circle: `M${cx - CIRCLE_R} ${cy}A${CIRCLE_R} ${CIRCLE_R} 0 1 1 ${cx + CIRCLE_R} ${cy}A${CIRCLE_R} ${CIRCLE_R} 0 1 1 ${cx - CIRCLE_R} ${cy}`,
    };
  }, [W, H]);

  /* ---------- clock ---------- */
  useEffect(() => {
    if (reduced) {
      const id = setTimeout(() => setTimelineDone(true), T.REDUCED_MOTION_HOLD);
      return () => clearTimeout(id);
    }
    t.value = withTiming(T.TOTAL + T.trailFade, { duration: T.TOTAL + T.trailFade, easing: Easing.linear });
    const id = setTimeout(() => setTimelineDone(true), T.TOTAL);
    return () => clearTimeout(id);
  }, [reduced, t]);

  // Never hang: continue after MAX_HOLD even if still loading (or offline).
  useEffect(() => {
    const id = setTimeout(() => setCapReached(true), Math.max(T.MAX_HOLD, reduced ? T.REDUCED_MOTION_HOLD : 0));
    return () => clearTimeout(id);
  }, [reduced]);

  const finish = useCallback(() => onFinish(), [onFinish]);

  useEffect(() => {
    if (exiting.current || !timelineDone || !(appReady || capReached)) return;
    exiting.current = true;
    exit.value = withTiming(1, { duration: T.EXIT_FADE, easing: Easing.inOut(Easing.quad) }, (done) => {
      if (done) runOnJS(finish)();
    });
  }, [timelineDone, appReady, capReached, exit, finish]);

  /* ---------- animated styles/props ---------- */
  const flashTop = useAnimatedProps(() => ({ strokeOpacity: flashOpacity(t.value), fillOpacity: flashOpacity(t.value) * 0.12 }));
  const flashBottom = useAnimatedProps(() => ({ strokeOpacity: flashOpacity(t.value), fillOpacity: flashOpacity(t.value) * 0.12 }));

  const logoStart = {
    dy: g.cy - (g.logoTop + g.logoH / 2),
    scale: NATIVE_LOGO_W / g.logoW,
  };
  const logoStyle = useAnimatedStyle(() => {
    const intro = easeOutCubic(progress(t.value, 0, T.intro.logoEnd));
    const pulse = pulseAmount(t.value);
    return {
      transform: [
        { translateY: logoStart.dy * (1 - intro) },
        { scale: (logoStart.scale + (1 - logoStart.scale) * intro) * (1 + 0.02 * pulse) },
      ],
    };
  });
  const glowOuter = useAnimatedProps(() => ({ strokeWidth: 28 * pulseAmount(t.value), strokeOpacity: 0.1 * pulseAmount(t.value) }));
  const glowInner = useAnimatedProps(() => ({ strokeWidth: 12 * pulseAmount(t.value), strokeOpacity: 0.22 * pulseAmount(t.value) }));

  const taglineStyle = useAnimatedStyle(() => ({ opacity: 0.7 * progress(t.value, T.intro.taglineStart, T.intro.taglineEnd) }));
  const loaderStyle = useAnimatedStyle(() => ({ opacity: progress(t.value, T.intro.loaderStart, T.intro.loaderEnd) }));
  const statusStyle = useAnimatedStyle(() => ({ opacity: 0.5 * progress(t.value, T.status.start, T.status.end) }));
  const whiteStyle = useAnimatedStyle(() => ({ opacity: exit.value }));

  const logoAll = `${LOGO_MERA}${LOGO_MAIDAAN}${LOGO_BAR}M${LOGO_SPOT.cx - LOGO_SPOT.r} ${LOGO_SPOT.cy}a${LOGO_SPOT.r} ${LOGO_SPOT.r} 0 1 0 ${LOGO_SPOT.r * 2} 0a${LOGO_SPOT.r} ${LOGO_SPOT.r} 0 1 0 ${-LOGO_SPOT.r * 2} 0`;

  return (
    <View
      style={styles.root}
      onLayout={() => NativeSplash.hideAsync().catch(() => {})}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={tr('splash.a11y')}
      accessibilityState={{ busy: true }}
    >
      <StatusBar style="light" />

      {/* Pitch + streaks */}
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Path d={g.pitch} fill="none" stroke={SPLASH_COLORS.line} strokeWidth={2} />
        <Path d={g.boxTop} fill="none" stroke={SPLASH_COLORS.line} strokeWidth={2} />
        <Path d={g.boxBottom} fill="none" stroke={SPLASH_COLORS.line} strokeWidth={2} />

        {!reduced && (
          <G>
            {/* 2. penalty-box flash */}
            <AnimatedPath d={`${g.boxTop}Z`} fill={SPLASH_COLORS.lime} stroke={SPLASH_COLORS.lime} strokeWidth={2} animatedProps={flashTop} />
            <AnimatedPath d={`${g.boxBottom}Z`} fill={SPLASH_COLORS.lime} stroke={SPLASH_COLORS.lime} strokeWidth={2} animatedProps={flashBottom} />
            {/* 1. boundary */}
            <Streak d={g.leftUp} length={g.sideLen} t={t} start={T.boundary.start} end={T.boundary.end} />
            <Streak d={g.leftDown} length={g.sideLen} t={t} start={T.boundary.start} end={T.boundary.end} />
            <Streak d={g.rightUp} length={g.sideLen} t={t} start={T.boundary.start} end={T.boundary.end} />
            <Streak d={g.rightDown} length={g.sideLen} t={t} start={T.boundary.start} end={T.boundary.end} />
            {/* 3. halfway line */}
            <Streak d={g.halfLeft} length={g.halfLen} t={t} start={T.halfway.start} end={T.halfway.end} />
            <Streak d={g.halfRight} length={g.halfLen} t={t} start={T.halfway.start} end={T.halfway.end} />
            {/* 4. centre circle */}
            <Streak d={g.circle} length={g.circleLen} t={t} start={T.circle.start} end={T.circle.end} />
          </G>
        )}
      </Svg>

      {/* Centre group */}
      <Animated.View style={[styles.abs, { top: g.logoTop, left: g.cx - g.logoW / 2, width: g.logoW, height: g.logoH }, logoStyle]}>
        <Svg width={g.logoW} height={g.logoH} viewBox={LOGO_VIEWBOX} style={styles.overflow}>
          {!reduced && (
            <>
              <AnimatedPath d={logoAll} fill="none" stroke={SPLASH_COLORS.lime} strokeLinejoin="round" animatedProps={glowOuter} />
              <AnimatedPath d={logoAll} fill="none" stroke={SPLASH_COLORS.lime} strokeLinejoin="round" animatedProps={glowInner} />
            </>
          )}
          <Path d={`${LOGO_MERA}${LOGO_MAIDAAN}${LOGO_BAR}`} fill={SPLASH_COLORS.lime} />
          <Path
            d={`M${LOGO_SPOT.cx - LOGO_SPOT.r} ${LOGO_SPOT.cy}a${LOGO_SPOT.r} ${LOGO_SPOT.r} 0 1 0 ${LOGO_SPOT.r * 2} 0a${LOGO_SPOT.r} ${LOGO_SPOT.r} 0 1 0 ${-LOGO_SPOT.r * 2} 0`}
            fill="none"
            stroke={SPLASH_COLORS.lime}
            strokeWidth={LOGO_SPOT.strokeWidth}
          />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.abs, styles.centerText, { top: g.taglineTop }, taglineStyle]}>
        <Text variant="overline" color="onNavy" style={styles.tagline}>
          {tr('splash.tagline')}
        </Text>
      </Animated.View>

      <Animated.View style={[styles.abs, { top: g.loaderTop, left: g.cx - LOADER / 2 }, loaderStyle]}>
        <AthleteLoader size={LOADER} t={t} still={reduced} />
      </Animated.View>

      <Animated.View style={[styles.abs, styles.centerText, { top: g.statusTop }, statusStyle]}>
        <Text variant="bodyS" color="onNavy" style={styles.status}>
          {tr('splash.status')}
        </Text>
      </Animated.View>

      {/* Exit: fade to white over 300 ms into the white Welcome / Home screen */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.white, whiteStyle]} />
    </View>
  );
}

function flashOpacity(time: number) {
  'worklet';
  const f = T.flash;
  if (time <= f.start || time >= f.end) return 0;
  if (time < f.peak) return 0.9 * progress(time, f.start, f.peak);
  if (time < f.low) return 0.9 - 0.75 * progress(time, f.peak, f.low);
  return 0.15 * (1 - progress(time, f.low, f.end));
}

function pulseAmount(time: number) {
  'worklet';
  const p = T.pulse;
  if (time <= p.start || time >= p.end) return 0;
  const x = time < p.mid ? progress(time, p.start, p.mid) : 1 - progress(time, p.mid, p.end);
  return x * x * (3 - 2 * x); // smoothstep
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPLASH_COLORS.navy, overflow: 'hidden' },
  abs: { position: 'absolute' },
  overflow: { overflow: 'visible' },
  centerText: { left: 0, right: 0, alignItems: 'center' },
  tagline: { fontSize: 12, lineHeight: 16, letterSpacing: 4 },
  status: { fontSize: 13, lineHeight: 18 },
  white: { backgroundColor: '#FFFFFF' },
});
