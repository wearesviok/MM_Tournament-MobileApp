import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useId, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Image as SvgImage, Path } from 'react-native-svg';
import { Logo } from '@/components/brand/Logo';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors, fontFamily } from '@/theme';

/** Collage photos (Unsplash, see assets/photos/CREDITS.md), left → right. */
const PHOTOS = [
  require('../../../assets/photos/corp-football.jpg') as number,
  require('../../../assets/photos/corp-badminton.jpg') as number,
  require('../../../assets/photos/corp-basketball.jpg') as number,
  require('../../../assets/photos/corp-athletics.jpg') as number,
];
/** Staggered tops for the four panels (fraction of collage height). */
const STAGGER = [0.06, 0, 0.04, 0.09];
/** Card width from which the heading and collage sit side by side, and the feature cards share a row. */
const WIDE = 640;

type Pt = [number, number];

/** Polygon with every corner rounded by r (quadratic corners). */
function roundedPoly(pts: Pt[], r: number) {
  const n = pts.length;
  const toward = (a: Pt, b: Pt): Pt => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(r, len / 2) / len;
    return [a[0] + dx * k, a[1] + dy * k];
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const a = toward(p, pts[(i - 1 + n) % n]!);
    const b = toward(p, pts[(i + 1) % n]!);
    d += `${i === 0 ? 'M' : 'L'}${a[0].toFixed(1)},${a[1].toFixed(1)} Q${p[0].toFixed(1)},${p[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)} `;
  }
  return `${d}Z`;
}

/**
 * Four slanted, rounded photo panels (football · badminton · basketball ·
 * athletics) with a thin lime arc behind them.
 */
function Collage({ w, h }: { w: number; h: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gap = Math.max(6, Math.round(w * 0.02));
  const skew = h * 0.26;
  const pw = (w - skew - gap * 3) / 4;
  const ph = h * 0.9;
  const panels = PHOTOS.map((src, i) => {
    const x = i * (pw + gap);
    const y = (STAGGER[i] ?? 0) * h;
    const d = roundedPoly(
      [
        [x + skew, y],
        [x + skew + pw, y],
        [x + pw, y + ph],
        [x, y + ph],
      ],
      Math.min(16, pw * 0.22),
    );
    return { src, x, y, d };
  });
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h}>
        <Defs>
          {panels.map((p, i) => (
            <ClipPath key={i} id={`cc${id}${i}`}>
              <Path d={p.d} />
            </ClipPath>
          ))}
        </Defs>
        {/* Lime geometric accent: a thin arc sweeping behind the panels. */}
        <Path d={`M${w * 0.02},${h * 0.98} Q${w * 0.1},${h * 0.02} ${w * 0.62},${-h * 0.02}`} stroke={colors.lime} strokeWidth={3} fill="none" strokeLinecap="round" />
        <Path d={`M${w * 0.4},${h * 1.0} Q${w * 0.96},${h * 1.02} ${w * 0.99},${h * 0.12}`} stroke={colors.lime} strokeWidth={3} fill="none" strokeLinecap="round" />
        {panels.map((p, i) => (
          <G key={i} clipPath={`url(#cc${id}${i})`}>
            <SvgImage href={p.src} x={p.x} y={p.y} width={pw + skew} height={ph} preserveAspectRatio="xMidYMid slice" />
          </G>
        ))}
      </Svg>
    </View>
  );
}

/** Lime crescents in the top-right and bottom-left corners (decor, behind everything). */
function Corners({ w, h }: { w: number; h: number }) {
  if (!w) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h}>
        <Path d={`M${w - 120},0 L${w},0 L${w},${110} Q${w - 30},${20} ${w - 120},0 Z`} fill={colors.lime} />
        <Path d={`M0,${h - 90} Q${16},${h - 16} ${100},${h} L0,${h} Z`} fill={colors.lime} />
      </Svg>
    </View>
  );
}

type Feature = { icon: 'calendar-month-outline' | 'trophy-outline' | 'account-group-outline'; title: string; sub: string };

/**
 * "Corporate Sports Events" (owner reference, Dec 2026): white card · logo ·
 * lime FOR COMPANIES pill · "Corporate" + "Sports Events" on a slanted lime
 * highlight · lime-ruled description · four-panel slanted sports collage ·
 * three icon-left feature cards · navy "Book Corporate Event" pill with a
 * lime arrow circle. Stacks on phones; side by side from 640 pt.
 */
export function CorporateBanner({ onBook }: { onBook: () => void }) {
  const { t } = useT();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const wide = size.w >= WIDE;
  const inner = Math.max(0, size.w - 40);
  const collageW = wide ? Math.round(inner * 0.5) : inner;
  // ~320 pt phones: smaller CTA type so "Book Corporate Event" fits beside the arrow.
  const narrow = inner > 0 && inner < 300;
  // Phone feature cards: ~82% of the inner width (max 290) so the next one peeks.
  const featW = Math.min(290, Math.round(inner * 0.82));
  const collageH = Math.round(collageW * (wide ? 0.62 : 0.6));
  const features: Feature[] = [
    { icon: 'calendar-month-outline', title: t('home.corpDays'), sub: t('home.corpDaysSub') },
    { icon: 'trophy-outline', title: t('home.corpTournaments'), sub: t('home.corpTournamentsSub') },
    { icon: 'account-group-outline', title: t('home.corpTeam'), sub: t('home.corpTeamSub') },
  ];
  return (
    <View style={styles.card} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Corners w={size.w} h={size.h} />

      <View style={[styles.head, wide && styles.headWide]}>
        <View style={wide ? styles.flex : undefined}>
          <View style={styles.brand}>
            <Logo width={46} color={colors.blue} />
            <Text variant="v2BodyBold" color="blue" style={styles.brandText} maxFontSizeMultiplier={1}>
              {'Mera\nMaidaan'}
            </Text>
          </View>

          <View style={styles.eyebrow}>
            <MaterialCommunityIcons name="briefcase-outline" size={15} color={colors.blue} />
            <Text variant="v2SmallBold" color="blue" numberOfLines={1} style={styles.caps} maxFontSizeMultiplier={1.1}>
              {t('home.corpEyebrow')}
            </Text>
          </View>

          <Text variant="liveTitle" color="blue" numberOfLines={1} accessibilityRole="header" style={styles.titleA} maxFontSizeMultiplier={1.15}>
            {t('home.corpTitleA')}
          </Text>
          <View style={styles.highlightWrap}>
            <View style={styles.highlight} />
            <Text variant="liveTitle" color="blue" numberOfLines={1} style={styles.titleB} maxFontSizeMultiplier={1.15}>
              {t('home.corpTitleB')}
            </Text>
          </View>

          <View style={styles.subRow}>
            <View style={styles.subRule} />
            <Text variant="v2Body" color="blue" numberOfLines={3} style={styles.sub} maxFontSizeMultiplier={1.2}>
              {t('home.corpSub')}
            </Text>
          </View>
        </View>

        {inner > 0 && (
          <View style={wide ? styles.collageWide : styles.collage}>
            <Collage w={collageW} h={collageH} />
          </View>
        )}
      </View>

      {/* Feature cards: one row. Phones swipe sideways (next card peeks); wide cards fit all three. */}
      {wide ? (
        <View style={[styles.features, styles.featuresWide]}>
          {features.map((f) => (
            <PressableScale
              key={f.title}
              onPress={onBook}
              pressedScale={0.98}
              accessibilityRole="button"
              accessibilityLabel={`${f.title}. ${f.sub}`}
              style={[styles.feature, wide ? styles.flex : { width: featW }]}
            >
              <View style={styles.featureIcon}>
                <MaterialCommunityIcons name={f.icon} size={26} color={colors.blue} />
              </View>
              <View style={styles.featureText}>
                <Text variant="v2Section" color="blue" numberOfLines={1} style={styles.featureTitle} maxFontSizeMultiplier={1.15}>
                  {f.title}
                </Text>
                <Text variant="v2Body" color="blue" numberOfLines={2} style={styles.featureSub} maxFontSizeMultiplier={1.2}>
                  {f.sub}
                </Text>
              </View>
            </PressableScale>
          ))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={featW + 12}
          snapToAlignment="start"
          decelerationRate="fast"
          style={styles.featureScroll}
          contentContainerStyle={styles.featureRow}
        >
          {features.map((f) => (
            <PressableScale
              key={f.title}
              onPress={onBook}
              pressedScale={0.98}
              accessibilityRole="button"
              accessibilityLabel={`${f.title}. ${f.sub}`}
              style={[styles.feature, wide ? styles.flex : { width: featW }]}
            >
              <View style={styles.featureIcon}>
                <MaterialCommunityIcons name={f.icon} size={26} color={colors.blue} />
              </View>
              <View style={styles.featureText}>
                <Text variant="v2Section" color="blue" numberOfLines={1} style={styles.featureTitle} maxFontSizeMultiplier={1.15}>
                  {f.title}
                </Text>
                <Text variant="v2Body" color="blue" numberOfLines={2} style={styles.featureSub} maxFontSizeMultiplier={1.2}>
                  {f.sub}
                </Text>
              </View>
            </PressableScale>
          ))}
        </ScrollView>
      )}

      <PressableScale onPress={onBook} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={t('home.corpCta')} style={[styles.cta, narrow && styles.ctaNarrow]}>
        <Text variant="v2Section" color="lime" numberOfLines={1} style={[styles.ctaText, narrow && styles.ctaTextNarrow]} maxFontSizeMultiplier={1.1}>
          {t('home.corpCta')}
        </Text>
        <View style={styles.ctaArrow}>
          <Ionicons name="arrow-forward" size={22} color={colors.blue} />
        </View>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 18,
    overflow: 'hidden',
    boxShadow: colors.clubShadow,
  },
  head: { gap: 18 },
  headWide: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  brandText: { fontFamily: fontFamily.bodyHeavy, fontSize: 14, lineHeight: 15 },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.lime,
    borderRadius: 99,
    paddingHorizontal: 14,
    height: 30,
    marginBottom: 12,
  },
  caps: { letterSpacing: 0.8, textTransform: 'uppercase' },
  titleA: { fontFamily: fontFamily.bodyBlack, fontSize: 34, lineHeight: 38 },
  // "Sports Events" sits on a slanted lime bar (owner reference).
  highlightWrap: { alignSelf: 'flex-start', paddingHorizontal: 10, marginLeft: -6, marginTop: 2 },
  highlight: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.lime, borderRadius: 6, transform: [{ skewX: '-14deg' }] },
  titleB: { fontFamily: fontFamily.bodyBlackItalic, fontSize: 30, lineHeight: 40 },
  subRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  subRule: { width: 4, borderRadius: 2, backgroundColor: colors.lime },
  sub: { flex: 1, fontSize: 16, lineHeight: 22 },
  collage: { alignItems: 'center' },
  collageWide: { flexShrink: 0 },
  features: { gap: 12 },
  featuresWide: { flexDirection: 'row' },
  // Bleeds to the card edges; vertical padding leaves room for the card shadows.
  featureScroll: { marginHorizontal: -20, marginVertical: -8, flexGrow: 0 },
  featureRow: { paddingHorizontal: 20, paddingVertical: 8, gap: 12 },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    boxShadow: `0px 6px 16px ${colors.shadowSoft}`,
  },
  featureIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.limeTint },
  featureText: { flex: 1, minWidth: 0, gap: 2 },
  featureTitle: { fontSize: 18, lineHeight: 22 },
  featureSub: { fontSize: 14, lineHeight: 19, opacity: 0.85 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.blue,
    paddingLeft: 24,
    paddingRight: 8,
  },
  ctaText: { fontFamily: fontFamily.bodyBlackItalic, fontSize: 20, flexShrink: 1 },
  ctaNarrow: { paddingLeft: 18 },
  ctaTextNarrow: { fontSize: 16.5 },
  ctaArrow: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
});
