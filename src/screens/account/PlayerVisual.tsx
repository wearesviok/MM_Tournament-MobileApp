import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { hasDraws, meterLayout, METER_TRACK, type MatchOutcome, type Report } from '@/account/report';
import { useT } from '@/i18n';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { useCountUp } from './useCountUp';

const PLAYER = require('../../../assets/images/account-player.webp');
const H = 330;
const DUR = 400;

/**
 * account-player.webp in the centre over faint court lines (decorative: hidden from screen readers). Bottom left: the
 * verified matches played up to the selected day (→ My Matches). Right: the lost / drawn / won meter with its labels.
 */
export function PlayerVisual({
  report,
  upTo,
  sports,
  onMatches,
  onShare,
  shareRef,
}: {
  report: Report;
  upTo: string;
  sports: string[];
  onMatches: () => void;
  /** Share my report: hidden until there is one verified match. */
  onShare?: () => void;
  shareRef?: Ref<ComponentRef<typeof View>>;
}) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const W = Math.min(width, 520);
  const imgW = Math.min(300, W - 90);
  const imgH = (imgW * 318) / 300;
  const imgLeft = Math.max(0, (W - 48 - imgW) / 2);
  const sx = W / 390;
  const played = useCountUp(report.played);
  const draws = sports.length === 0 || sports.some(hasDraws) || report.drawn > 0;
  const rate = report.winRate === null ? '–' : `${report.winRate}%`;
  const meterLabel = report.played
    ? t(draws ? 'account.meter.a11y' : 'account.meter.a11yNoDraws', { w: report.won, d: report.drawn, l: report.lost, rate, upTo })
    : t('account.meter.empty');
  const { heights, labels } = meterLayout(report);
  return (
    <View style={[st.wrap, { width: W }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={W} height={322} viewBox={`0 0 ${W} 322`} style={st.abs}>
          <Path d={`M0 300L${120 * sx} 214H${300 * sx}L${W} 290M${60 * sx} 258H${330 * sx}M${195 * sx} 214V322`} stroke={ac.court} strokeWidth={2} fill="none" />
        </Svg>
        <Image source={PLAYER} style={[st.abs, { left: imgLeft, top: 2, width: imgW, height: imgH }]} contentFit="contain" accessible={false} />
      </View>

      <Pressable onPress={onMatches} accessibilityRole="button" accessibilityLabel={t('account.matchesPlayedA11y', { n: report.played, upTo })} style={st.played}>
        <AT size={76} w={800} condensed style={st.big} maxFontSizeMultiplier={1.1}>
          {played}
        </AT>
        <View style={st.playedRow}>
          <AT size={15} w={800} condensed em={0.6} style={st.glowS} maxFontSizeMultiplier={1.3}>
            {t('account.matchesPlayed')}
          </AT>
          <Ionicons name="chevron-forward" size={15} color={ac.navy} />
        </View>
        <AT size={12} w={600} color={ac.text2} style={st.glowS} maxFontSizeMultiplier={1.3}>
          {upTo}
        </AT>
      </Pressable>

      <View style={st.meter} accessible accessibilityRole="image" accessibilityLabel={meterLabel}>
        <View style={st.track}>
          <Seg h={heights.lost} color={ac.meterLost} />
          <Seg h={heights.drawn} color={ac.white} />
          <Seg h={heights.won} color={ac.lime} />
        </View>
        <View style={st.meterIcon}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path d="M5 20V11M12 20V4M19 20v-6" stroke={ac.white} strokeWidth={2} strokeLinecap="round" />
          </Svg>
        </View>
      </View>
      <View style={st.labels} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {labels.map((l) => (
          <MeterLabel key={l.key} k={l.key} value={l.value} top={l.top} />
        ))}
      </View>

      {onShare && report.played > 0 ? (
        <Pressable ref={shareRef} onPress={onShare} accessibilityRole="button" accessibilityLabel={t('account.shareA11y')} style={st.share}>
          <View style={st.shareDot}>
            <Ionicons name="share-social-outline" size={17} color={ac.lime} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

function Seg({ h, color }: { h: number; color: string }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(h);
  useEffect(() => {
    v.value = withTiming(h, { duration: reduced ? 0 : DUR });
  }, [h, reduced, v]);
  const style = useAnimatedStyle(() => ({ height: v.value }));
  return <Animated.View style={[{ backgroundColor: color }, style]} />;
}

function MeterLabel({ k, value, top }: { k: MatchOutcome; value: number; top: number }) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const y = useSharedValue(top);
  useEffect(() => {
    y.value = withTiming(top, { duration: reduced ? 0 : DUR });
  }, [top, reduced, y]);
  const style = useAnimatedStyle(() => ({ top: y.value }));
  const shown = useCountUp(value);
  return (
    <Animated.View style={[st.label, k === 'won' && st.labelWon, style]}>
      <AT size={15} w={800} maxFontSizeMultiplier={1.2}>
        {shown}
      </AT>
      <AT size={12} w={500} maxFontSizeMultiplier={1.2}>
        {t(`account.meter.${k}`)}
      </AT>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { height: H, marginHorizontal: -14, alignSelf: 'center' },
  abs: { position: 'absolute', left: 0, top: 0 },
  played: { position: 'absolute', left: 16, bottom: 8 },
  big: { lineHeight: 66, textShadowColor: ac.white, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } },
  playedRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 6 },
  glowS: { textShadowColor: ac.white, textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } },
  meter: { position: 'absolute', right: 14, top: 10, width: 34, height: 296, paddingTop: 8, paddingHorizontal: 9, paddingBottom: 40, borderRadius: 17, backgroundColor: ac.navy },
  track: { height: METER_TRACK, borderRadius: 8, overflow: 'hidden', backgroundColor: ac.meterTrack },
  meterIcon: { position: 'absolute', left: 0, right: 0, bottom: 12, alignItems: 'center' },
  labels: { position: 'absolute', right: 54, top: 18, height: METER_TRACK },
  label: {
    position: 'absolute',
    right: 0,
    height: 26,
    paddingHorizontal: 9,
    borderRadius: 13,
    backgroundColor: ac.white,
    boxShadow: ac.label,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  labelWon: { backgroundColor: ac.lime },
  share: { position: 'absolute', right: 52, bottom: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  shareDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: ac.navy, boxShadow: '0px 4px 10px rgba(11,22,51,0.22)', alignItems: 'center', justifyContent: 'center' },
});
