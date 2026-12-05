import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { memo, useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { colors, fontFamily, jt } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'organise';

/**
 * Card look per action (from the owner's card sample): two dark navy cards
 * (Explore Tournaments, Organise) and two light cards (Challenge, Find
 * Players), each with a hero picture fading in from the right.
 * Pictures: assets/images/cards (design-phase placeholders cut from the sample).
 */
const LOOK: Record<ActionArtKind, { dark: boolean; image: number; aspect: number; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  join: { dark: true, image: require('../../../assets/images/cards/trophy.jpg') as number, aspect: 264 / 294, icon: 'trophy-outline' },
  challenge: { dark: false, image: require('../../../assets/images/cards/players.jpg') as number, aspect: 337 / 326, icon: 'sword-cross' },
  players: { dark: false, image: require('../../../assets/images/cards/player10.jpg') as number, aspect: 314 / 484, icon: 'account-group' },
  organise: { dark: true, image: require('../../../assets/images/cards/clipboard.jpg') as number, aspect: 264 / 424, icon: 'calendar-month-outline' },
};

export const ACTION_CARD_H = 212;
const PAD = 14;
const MAXF = 1.15; // fixed-height card: cap scaling so large system fonts never clip

/**
 * Home action card: icon, bold italic title with a lime bar, short subtitle,
 * a hero picture on the right and a lime pill ("From ₹500 →") at the bottom.
 * The pill hides when there is no data.
 */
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
  /** Bold part of the pill, e.g. "₹500" or "25+". */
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
  const look = LOOK[art];
  const dark = look.dark;
  const bg = dark ? jt.blue : jt.white;
  const pill = metaValue ? [metaPrefix, metaValue, metaLabel].filter(Boolean).join(' ') : '';
  // Picture box keeps the picture's own shape (whole subject visible), ~82% of the card height.
  // Light cards: shorter so the players start below the navy title (keeps it readable).
  const imgH = Math.round(ACTION_CARD_H * (dark ? 0.82 : 0.68));
  const imgW = Math.min(width, Math.round(imgH * look.aspect));
  const [id] = useState(() => `ac${Math.random().toString(36).slice(2, 8)}`);

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}${pill ? `. ${pill}` : ''}`}
      accessibilityHint={hint}
      style={[styles.card, { width, backgroundColor: bg }, dark ? styles.cardDark : styles.cardLight]}
    >
      {/* Picture bottom-right, faded into the card from the left and the top. */}
      <View style={[styles.art, { width: imgW, height: imgH }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image source={look.image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right bottom" transition={0} />
        <Svg width={imgW} height={imgH} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={`${id}x`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={bg} stopOpacity={1} />
              <Stop offset={dark ? '0.14' : '0.22'} stopColor={bg} stopOpacity={dark ? 0.8 : 0.9} />
              <Stop offset={dark ? '0.42' : '0.55'} stopColor={bg} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id={`${id}y`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={bg} stopOpacity={1} />
              <Stop offset="0.16" stopColor={bg} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={imgW} height={imgH} fill={`url(#${id}x)`} />
          <Rect width={imgW} height={imgH} fill={`url(#${id}y)`} />
        </Svg>
      </View>

      {/* Lime slash accent: top-right on dark cards, bottom-left on light ones. */}
      <Svg width={width} height={ACTION_CARD_H} style={StyleSheet.absoluteFill} pointerEvents="none">
        {dark ? (
          <Polygon points={`${width * 0.7},0 ${width},0 ${width},${ACTION_CARD_H * 0.2} ${width * 0.86},${ACTION_CARD_H * 0.08}`} fill={jt.lime} />
        ) : (
          <Polygon points={`0,${ACTION_CARD_H * 0.82} 0,${ACTION_CARD_H} ${width * 0.34},${ACTION_CARD_H}`} fill={jt.lime} />
        )}
      </Svg>

      <View style={dark ? styles.iconBare : styles.iconTile}>
        <MaterialCommunityIcons name={look.icon} size={dark ? 26 : 20} color={dark ? jt.lime : jt.ink} />
      </View>
      <Text
        variant="actionTitle"
        color={dark ? 'onBlue' : 'blue'}
        numberOfLines={2}
        style={[styles.title, { fontFamily: fontFamily.bodyBlackItalic }]}
        maxFontSizeMultiplier={MAXF}
      >
        {title}
      </Text>
      <View style={styles.bar} />
      <Text variant="v2Body" color={dark ? 'onBlueSoft' : 'ink'} numberOfLines={2} style={styles.desc} maxFontSizeMultiplier={MAXF}>
        {description}
      </Text>

      <View style={styles.footer}>
        {metaLoading ? (
          <SkeletonGroup>
            <Skeleton width={96} height={34} r={17} />
          </SkeletonGroup>
        ) : metaValue ? (
          <View style={styles.pill}>
            <Text variant="v2BodyBold" color="onLime" numberOfLines={1} style={styles.pillText} maxFontSizeMultiplier={1}>
              {pill}
            </Text>
            <Ionicons name="arrow-forward" size={15} color={colors.onLime} />
          </View>
        ) : (
          <View style={[styles.pill, styles.pillArrowOnly]}>
            <Ionicons name="arrow-forward" size={16} color={colors.onLime} />
          </View>
        )}
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: { height: ACTION_CARD_H, borderRadius: 24, padding: PAD, overflow: 'hidden', borderWidth: 1 },
  cardDark: { borderColor: jt.white16, boxShadow: `0px 8px 20px ${jt.shadow16}` },
  cardLight: { borderColor: jt.line, boxShadow: `0px 6px 16px ${colors.shadowSoft}` },
  art: { position: 'absolute', right: 0, bottom: 0 },
  iconBare: { height: 30, justifyContent: 'center', alignSelf: 'flex-start' },
  iconTile: { width: 32, height: 32, borderRadius: 9, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, lineHeight: 22, marginTop: 8, maxWidth: '96%' },
  bar: { width: 26, height: 4, borderRadius: 2, backgroundColor: jt.lime, marginTop: 7 },
  desc: { marginTop: 7, maxWidth: '66%', fontSize: 12.5, lineHeight: 16 },
  footer: { position: 'absolute', left: PAD, bottom: PAD, right: PAD },
  pill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, borderRadius: 17, backgroundColor: jt.lime, paddingHorizontal: 12, maxWidth: '100%', boxShadow: `0px 4px 12px ${jt.shadow16}` },
  pillArrowOnly: { width: 34, paddingHorizontal: 0, justifyContent: 'center' },
  pillText: { fontSize: 13.5, lineHeight: 16, flexShrink: 1 },
});
