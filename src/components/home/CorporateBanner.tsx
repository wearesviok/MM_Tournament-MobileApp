import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Rect } from 'react-native-svg';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors } from '@/theme';

const ART = 150;

/**
 * Office team celebrating: the middle player (lime kit) lifts a trophy, two
 * colleagues cheer either side (one with a lanyard ID, one in a tie), with
 * confetti and a soft ground shadow. Flat shapes in the brand palette.
 */
function TeamCelebration() {
  const arm = { strokeWidth: 7, strokeLinecap: 'round' as const };
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={ART} height={ART} viewBox="0 0 150 150">
        {/* ground */}
        <Ellipse cx="75" cy="146" rx="66" ry="5" fill={colors.onBlueFaint} />

        {/* confetti */}
        <Rect x="18" y="22" width="7" height="4" rx="1" fill={colors.lime} transform="rotate(-30 21 24)" />
        <Rect x="122" y="16" width="7" height="4" rx="1" fill={colors.surface} transform="rotate(25 125 18)" />
        <Rect x="134" y="52" width="6" height="4" rx="1" fill={colors.lime} transform="rotate(-15 137 54)" />
        <Rect x="8" y="58" width="6" height="4" rx="1" fill={colors.surface} transform="rotate(40 11 60)" />
        <Circle cx="40" cy="40" r="3" fill={colors.surface} />
        <Circle cx="108" cy="38" r="3" fill={colors.lime} />
        <Path d="M27 6 L29 11 L34 13 L29 15 L27 20 L25 15 L20 13 L25 11 Z" fill={colors.lime} />
        <Path d="M128 80 L129.5 84 L133.5 85.5 L129.5 87 L128 91 L126.5 87 L122.5 85.5 L126.5 84 Z" fill={colors.surface} />

        {/* trophy */}
        <Path d="M64 10 C56 10 54 22 64 26" stroke={colors.lime} strokeWidth="3.5" fill="none" />
        <Path d="M86 10 C94 10 96 22 86 26" stroke={colors.lime} strokeWidth="3.5" fill="none" />
        <Path d="M62 6 H88 V16 Q88 34 75 34 Q62 34 62 16 Z" fill={colors.lime} />
        <Polygon points="75,12 77,17 82,17 78,20 79.5,25 75,22 70.5,25 72,20 68,17 73,17" fill={colors.blueDeep} />
        <Rect x="72" y="34" width="6" height="8" fill={colors.lime} />
        <Rect x="65" y="42" width="20" height="6" rx="2" fill={colors.lime} />

        {/* middle player: lime kit, both arms holding the trophy */}
        <Path d="M63 90 L50 68 L66 48" stroke={colors.lime} fill="none" strokeLinejoin="round" {...arm} />
        <Path d="M87 90 L100 68 L84 48" stroke={colors.lime} fill="none" strokeLinejoin="round" {...arm} />
        <Circle cx="75" cy="68" r="10" fill={colors.surface} />
        <Rect x="59" y="81" width="32" height="58" rx="13" fill={colors.lime} />
        <Rect x="71" y="90" width="8" height="12" rx="2" fill={colors.blueDeep} />

        {/* left colleague: white shirt, lanyard ID, waving */}
        <Line x1="42" y1="106" x2="50" y2="80" stroke={colors.surface} {...arm} />
        <Circle cx="33" cy="90" r="9" fill={colors.surface} />
        <Rect x="20" y="102" width="27" height="40" rx="11" fill={colors.surface} />
        <Path d="M28 102 L33 114 L38 102" stroke={colors.blue} strokeWidth="2.5" fill="none" />
        <Rect x="29" y="114" width="8" height="10" rx="2" fill={colors.blue} />

        {/* right colleague: blue shirt, tie, fist up */}
        <Line x1="108" y1="106" x2="100" y2="80" stroke={colors.blue} {...arm} />
        <Circle cx="99" cy="78" r="4.5" fill={colors.surface} />
        <Circle cx="117" cy="90" r="9" fill={colors.surface} />
        <Rect x="103" y="102" width="27" height="40" rx="11" fill={colors.blue} />
        <Path d="M116.5 103 L120 107 L118.5 122 L116.5 125 L114.5 122 L113 107 Z" fill={colors.lime} />
      </Svg>
    </View>
  );
}

/** Faint pitch centre-circle, behind everything (decor). */
function Backdrop({ w, h }: { w: number; h: number }) {
  if (!w) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h}>
        <Circle cx={w * 0.88} cy={h * 0.16} r={92} stroke={colors.onBlueFaint} strokeWidth={2} fill="none" />
        <Line x1={w * 0.58} y1={0} x2={w * 0.58} y2={h * 0.34} stroke={colors.onBlueFaint} strokeWidth={2} />
      </Svg>
    </View>
  );
}

/**
 * "Corporate Sports Events" banner shown at the end of Home: deep-blue card
 * with a celebrating-team illustration, three offer tiles and a full-width
 * lime booking button.
 */
export function CorporateBanner({ onBook }: { onBook: () => void }) {
  const { t } = useT();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const items: { icon: 'calendar-month-outline' | 'trophy-outline' | 'account-group-outline'; label: string }[] = [
    { icon: 'calendar-month-outline', label: t('home.corpDays') },
    { icon: 'trophy-outline', label: t('home.corpTournaments') },
    { icon: 'account-group-outline', label: t('home.corpTeam') },
  ];
  return (
    <View style={styles.card} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Backdrop w={size.w} h={size.h} />
      <View style={styles.art}>
        <TeamCelebration />
      </View>

      <View style={styles.copy}>
        <View style={styles.eyebrow}>
          <MaterialCommunityIcons name="briefcase-outline" size={13} color={colors.lime} />
          <Text variant="v2SmallBold" color="lime" numberOfLines={1} style={styles.caps} maxFontSizeMultiplier={1.1}>
            {t('home.corpEyebrow')}
          </Text>
        </View>
        <Text variant="liveTitle" color="onBlue" numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={1.15}>
          {t('home.corpTitleA')}
        </Text>
        <Text variant="liveTitle" color="lime" numberOfLines={2} maxFontSizeMultiplier={1.15}>
          {t('home.corpTitleB')}
        </Text>
        <Text variant="v2Body" color="onBlueSoft" numberOfLines={3} style={styles.sub} maxFontSizeMultiplier={1.2}>
          {t('home.corpSub')}
        </Text>
      </View>

      <View style={styles.items}>
        {items.map((it) => (
          <View key={it.label} style={styles.item}>
            <View style={styles.iconDot}>
              <MaterialCommunityIcons name={it.icon} size={20} color={colors.blueDeep} />
            </View>
            <Text variant="v2SmallBold" color="onBlue" align="center" numberOfLines={2} maxFontSizeMultiplier={1.15}>
              {it.label}
            </Text>
          </View>
        ))}
      </View>

      <PressableScale onPress={onBook} accessibilityRole="button" accessibilityLabel={t('home.corpCta')} style={styles.cta}>
        <Text variant="v2Section" color="onLime" numberOfLines={1} style={styles.ctaText} maxFontSizeMultiplier={1.1}>
          {t('home.corpCta')}
        </Text>
        <View style={styles.ctaArrow}>
          <Ionicons name="arrow-forward" size={18} color={colors.lime} />
        </View>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.blueDeep, borderRadius: 24, padding: 20, gap: 18, overflow: 'hidden' },
  art: { position: 'absolute', top: 14, right: 4 },
  copy: { marginRight: ART - 10, minHeight: ART - 6 },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.limeBorder,
    borderRadius: 99,
    paddingHorizontal: 10,
    height: 26,
    marginBottom: 10,
  },
  caps: { letterSpacing: 0.8, textTransform: 'uppercase' },
  sub: { marginTop: 6 },
  items: { flexDirection: 'row', gap: 8 },
  item: { flex: 1, minWidth: 0, alignItems: 'center', gap: 8, backgroundColor: colors.onBlueFaint, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 6 },
  iconDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52, borderRadius: 26, backgroundColor: colors.lime, paddingLeft: 22, paddingRight: 6 },
  ctaText: { fontSize: 16, flexShrink: 1 },
  ctaArrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.blueDeep, alignItems: 'center', justifyContent: 'center' },
});
