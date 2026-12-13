import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useId, useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Image as SvgImage, LinearGradient, Mask, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors, fontFamily, lv } from '@/theme';
import { GlowRing } from './GlowRing';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'venues';

/**
 * Home action card (owner spec, Dec 2026): a square, navy gradient card with a thin light
 * border, raised off the page:
 *   top-left     big lime stat, white label under it
 *   right        the picture, sized so it never touches the stat, title or subtitle
 *   bottom-left  bold italic white title (same spot on every card), subtitle
 *   bottom-right round glass icon badge, aligned with the subtitle
 * `aspect` = picture width / height. `fade` = the subject is cropped (e.g. at the
 * waist), so its bottom edge fades out instead of ending in a hard line.
 * Pictures: transparent PNG cut-outs in assets/images/cards.
 */
const LOOK: Record<ActionArtKind, { image: number; aspect: number; fade: boolean; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  join: { image: require('../../../assets/images/cards/trophy.png') as number, aspect: 480 / 511, fade: false, icon: 'trophy-outline' },
  challenge: { image: require('../../../assets/images/cards/players.png') as number, aspect: 480 / 518, fade: false, icon: 'sword-cross' },
  players: { image: require('../../../assets/images/cards/player17.png') as number, aspect: 480 / 360, fade: true, icon: 'account-group-outline' },
  // Floodlit mini ground with a lime location pin (owner's art, cut out of its app-icon background).
  venues: { image: require('../../../assets/images/cards/venues.png') as number, aspect: 480 / 354, fade: false, icon: 'map-marker-outline' },
};

const R = 24;
const BORDER = 1.5;
const PAD = 12;
const GAP = 6; // clear space kept between the picture and any text
/** Width of the longest subtitle ("Find events near you") per point of font size, Barlow Regular, with a little slack. */
const SUB_EM = 9.0;

/** Width of the longest title ("Tournaments") per point of font size, Barlow Black Italic, incl. the italic overhang. */
const TITLE_EM = 5.85;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Square card (width = height). Bottom row, identical on all four cards:
 *   [ title            ]  (badge)
 *   [ subtitle (1 line) ]
 * text block left (flex 1), round badge right, centred against the whole text block;
 * the row has a fixed height so every title, subtitle and badge sits at the same spot.
 * Owner spec sizes (56 pt badge, 16 pt gap, 24 pt icon) are for a large card, so they
 * scale with the card width (≈ 29 pt badge, 6 pt gap on a 390-wide phone, leaving the
 * titles as much room as possible). One title size for all four cards, the largest (≤ 20 pt) at which "Tournaments" fits; the subtitle
 * shrinks to fit one line (10–12 pt) and ellipsizes only if it still can't.
 */
function metrics(width: number) {
  const inner = width - BORDER * 2 - PAD * 2;
  const badge = clamp(Math.round(width * 0.17), 28, 56);
  const icon = Math.round(badge * 0.43);
  const rowGap = clamp(Math.round(width * 0.035), 6, 16);
  const textW = inner - badge - rowGap;
  const titleSize = Math.min(20, Math.floor((textW / TITLE_EM) * 2) / 2);
  const subSize = clamp(Math.floor((textW / SUB_EM) * 10) / 10, 10, 12);
  const titleLH = titleSize + 1;
  const subLH = Math.round(subSize * 1.3);
  const footH = Math.max(badge, titleLH + 4 + subLH);
  return { badge, icon, rowGap, titleSize, titleLH, subSize, subLH, footH, statSize: width >= 145 ? 24 : 21 };
}

/**
 * Picture box: the biggest size that fits either in the column right of the stat
 * (tall pictures) or in the band under the stat (wide pictures), never over text.
 * The stat's real size is measured, so short stats ("5 events") leave a bigger picture.
 */
function artBox(width: number, aspect: number, footH: number, stat: { w: number; h: number }) {
  const innerW = width - BORDER * 2;
  const right = innerW - GAP;
  const bottom = width - BORDER * 2 - PAD - footH - GAP;
  const colTop = GAP;
  const bandTop = PAD + stat.h + GAP;
  const colW = right - (PAD + stat.w + GAP);
  const fullW = right - PAD;
  const hCol = Math.min(bottom - colTop, colW / aspect);
  const hBand = Math.min(bottom - bandTop, fullW / aspect);
  const inCol = hCol >= hBand;
  const h = Math.max(0, Math.floor(inCol ? hCol : hBand));
  const w = Math.floor(h * aspect);
  const top = inCol ? colTop : bandTop;
  return { x: right - w, y: Math.round(top + (bottom - top - h) / 2), w, h };
}

/** Home action card. The stat hides when there is no data. The whole card is the button. */
export const ActionCard = memo(function ActionCard({
  title,
  description,
  art,
  width,
  metaValue,
  metaLabel,
  metaPrefix,
  metaLoading,
  hint,
  onPress,
}: {
  title: string;
  description: string;
  art: ActionArtKind;
  width: number;
  /** Big lime number of the stat, e.g. "25+". */
  metaValue?: string;
  /** Text after the value, e.g. "teams". */
  metaLabel?: string;
  /** Text before the value, e.g. "From". */
  metaPrefix?: string;
  metaLoading?: boolean;
  isSample?: boolean;
  hint?: string;
  onPress: () => void;
}) {
  const id = `ac${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const look = LOOK[art];
  const m = metrics(width);
  const pill = metaValue ? [metaPrefix, metaValue, metaLabel].filter(Boolean).join(' ') : '';
  const statLabel = [metaPrefix, metaLabel].filter(Boolean).join(' ');
  // Until measured, assume the widest stat ("160+ players").
  const [stat, setStat] = useState({ w: 58, h: 42 });
  const box = artBox(width, look.aspect, m.footH, stat);

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}${pill ? `. ${pill}` : ''}`}
      accessibilityHint={hint}
      style={[styles.card, { width, height: width }]}
    >
      {/* Fill + picture, clipped to the rounded corners (the card itself can't clip, or its shadow would be cut). */}
      <View style={styles.clip} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={width} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lv.cardTop} />
              <Stop offset="1" stopColor={lv.cardBottom} />
            </LinearGradient>
            <RadialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={colors.lime} stopOpacity={0.14} />
              <Stop offset="1" stopColor={colors.lime} stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`${id}vg`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={1} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
            <Mask id={`${id}v`} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.w} height={box.h}>
              <Rect x={box.x} y={box.y} width={box.w} height={box.h} fill={`url(#${id}vg)`} />
            </Mask>
          </Defs>
          <Rect width={width} height={width} fill={`url(#${id}f)`} />
          <Rect x={box.x - box.w * 0.15} y={box.y - box.h * 0.1} width={box.w * 1.3} height={box.h * 1.2} fill={`url(#${id}g)`} />
          <G mask={look.fade ? `url(#${id}v)` : undefined}>
            <SvgImage href={look.image} x={box.x} y={box.y} width={box.w} height={box.h} preserveAspectRatio="xMidYMid meet" />
          </G>
        </Svg>
      </View>

      {/* Stat: big lime number with its label underneath ("42+" / "events"). */}
      <View
        style={styles.stat}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          if (Math.abs(w - stat.w) > 1 || Math.abs(h - stat.h) > 1) setStat({ w: Math.ceil(w), h: Math.ceil(h) });
        }}
      >
        {metaLoading ? (
          <SkeletonGroup>
            <Skeleton tone="navy" width={52} height={26} r={6} />
            <Skeleton tone="navy" width={48} height={12} r={4} style={styles.skelGap} />
          </SkeletonGroup>
        ) : metaValue ? (
          <>
            <Text numberOfLines={1} style={[styles.statValue, { fontSize: m.statSize, lineHeight: m.statSize + 2 }]} maxFontSizeMultiplier={1}>
              {metaValue}
            </Text>
            {!!statLabel && (
              // Up to 2 lines: a two-word label ("available / venues") stays narrow so the picture keeps the column beside it.
              <Text variant="v2Body" color="onBlue" numberOfLines={2} style={styles.statLabel} maxFontSizeMultiplier={1}>
                {statLabel}
              </Text>
            )}
          </>
        ) : null}
      </View>

      {/* Bottom row: [title / subtitle] left, ringed badge right, centred against both lines. */}
      <View style={[styles.foot, { height: m.footH, gap: m.rowGap }]}>
        <View style={styles.words}>
          <Text variant="actionTitle" color="onBlue" numberOfLines={1} style={[styles.title, { fontSize: m.titleSize, lineHeight: m.titleLH }]} maxFontSizeMultiplier={1}>
            {title}
          </Text>
          <Text variant="v2Body" numberOfLines={1} style={[styles.desc, { fontSize: m.subSize, lineHeight: m.subLH }]} maxFontSizeMultiplier={1}>
            {description}
          </Text>
        </View>
        {/* Navy badge with a 2 pt lime ring on its edge that slowly rotates (the icon stays still). */}
        <View style={{ width: m.badge, height: m.badge }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.badge, { width: m.badge, height: m.badge, borderRadius: m.badge / 2 }]}>
            <MaterialCommunityIcons name={look.icon} size={m.icon} color={colors.lime} />
          </View>
          <GlowRing size={m.badge} stroke={2} soft style={styles.badgeRing} />
        </View>
      </View>
    </PressableScale>
  );
});

const shadow = { textShadowColor: lv.cardBottom, textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } } as const;

const styles = StyleSheet.create({
  card: {
    borderRadius: R,
    padding: PAD,
    justifyContent: 'space-between',
    backgroundColor: lv.cardBottom,
    borderWidth: BORDER,
    borderColor: lv.cardBorder,
    boxShadow: lv.neuRaised,
  },
  clip: { ...StyleSheet.absoluteFill, borderRadius: R - BORDER, overflow: 'hidden' },
  stat: { alignSelf: 'flex-start', zIndex: 2 },
  statValue: { color: colors.lime, fontFamily: fontFamily.bodyHeavy, ...shadow },
  statLabel: { fontSize: 12, lineHeight: 14, ...shadow },
  skelGap: { marginTop: 4 },
  foot: { zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: fontFamily.bodyBlackItalic, ...shadow },
  desc: { marginTop: 4, color: lv.cardSubtitle },
  badgeRing: { top: 0, left: 0 },
  badge: { alignItems: 'center', justifyContent: 'center', backgroundColor: lv.badgeFill },
});
