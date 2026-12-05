import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { memo, useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors, fontFamily, jt } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'organise';
export type LiveActivity = { count: number; label: string; avatars: { initials: string; color: string }[] };

/**
 * "Ticket × player card" (owner's design): photo top with a navy wash, inner
 * outline, big number + kicker, icon tile, uppercase title; tear-off stub with
 * notches, live count, avatars and a round arrow. Lime stub + lime outline on
 * Tournaments / Organise; white stub + soft outline on Challenge / Find Players.
 * Pictures are design-phase placeholders (assets/images).
 */
const LOOK: Record<ActionArtKind, { lime: boolean; image: number; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  join: { lime: true, image: require('../../../assets/images/cards/trophy.jpg') as number, icon: 'trophy-outline' },
  challenge: { lime: false, image: require('../../../assets/images/hero-stadium.jpg') as number, icon: 'sword-cross' },
  players: { lime: false, image: require('../../../assets/images/cards/players.jpg') as number, icon: 'account-group-outline' },
  organise: { lime: true, image: require('../../../assets/photos/live-football.jpg') as number, icon: 'calendar-month-outline' },
};

const TOP_H = 172;
const STUB_H = 66;
export const ACTION_CARD_H = TOP_H + STUB_H;
const NOTCH = 9;
const MAXF = 1.1; // fixed-height card: cap scaling so large system fonts never clip

/** Home action card ("ticket × player card"). Stub content hides when there's no data. */
export const ActionCard = memo(function ActionCard({
  title,
  description,
  art,
  width,
  value,
  kicker,
  live,
  loading,
  hint,
  onPress,
}: {
  title: string;
  description: string;
  art: ActionArtKind;
  width: number;
  /** Big number on the photo, e.g. "₹500", "25+". */
  value?: string;
  /** Small tracked label under it, e.g. "ENTRY FROM". */
  kicker: string;
  /** Stub: "248 playing now" + avatars. */
  live?: LiveActivity;
  loading?: boolean;
  hint?: string;
  onPress: () => void;
}) {
  const look = LOOK[art];
  // Narrow cards (≤ ~165 pt, e.g. 360-wide phones): 2 avatars + smaller arrow so the count never truncates.
  const narrow = width < 165;
  const [id] = useState(() => `tc${Math.random().toString(36).slice(2, 8)}`);
  const a11y = [title, description, value && `${value} ${kicker.toLowerCase()}`, live && `${live.count} ${live.label}`].filter(Boolean).join('. ');

  return (
    <PressableScale onPress={onPress} pressedScale={0.97} accessibilityRole="button" accessibilityLabel={a11y} accessibilityHint={hint} style={[styles.card, { width }]}>
      {/* ── top: photo with navy wash ── */}
      <View style={styles.top}>
        <Image source={look.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessible={false} />
        <Svg width={width} height={TOP_H} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={jt.blue} stopOpacity={0.55} />
              <Stop offset="0.55" stopColor={jt.blue} stopOpacity={0.78} />
              <Stop offset="1" stopColor={jt.blue} stopOpacity={0.97} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={TOP_H} fill={`url(#${id})`} />
        </Svg>
        <View style={[styles.outline, look.lime ? styles.outlineLime : styles.outlineSoft]} pointerEvents="none" />

        <View style={styles.topRow}>
          <View style={styles.flex}>
            {loading ? (
              <SkeletonGroup>
                <Skeleton tone="navy" width={70} height={28} r={8} />
              </SkeletonGroup>
            ) : (
              <Text variant="v2Body" color="lime" numberOfLines={1} style={[styles.value, { fontFamily: fontFamily.bodyBlackItalic }]} maxFontSizeMultiplier={1}>
                {value ?? '—'}
              </Text>
            )}
            <Text variant="v2SmallBold" color="onBlue" numberOfLines={1} style={styles.kicker} maxFontSizeMultiplier={1}>
              {kicker.toUpperCase()}
            </Text>
          </View>
          <View style={styles.iconTile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <MaterialCommunityIcons name={look.icon} size={19} color={jt.ink} />
          </View>
        </View>

        <View style={styles.bottomText}>
          <Text variant="v2Body" color="onBlue" numberOfLines={2} style={[styles.title, { fontFamily: fontFamily.displayBlack }]} maxFontSizeMultiplier={MAXF}>
            {title.toUpperCase()}
          </Text>
          <Text variant="v2Body" color="onBlueSoft" numberOfLines={1} style={styles.desc} maxFontSizeMultiplier={MAXF}>
            {description}
          </Text>
        </View>
      </View>

      {/* ── tear-off stub ── */}
      <View style={[styles.stub, { backgroundColor: look.lime ? jt.lime : jt.white }]}>
        <View style={styles.flex}>
          {loading ? (
            <SkeletonGroup>
              <Skeleton width={72} height={18} r={6} />
              <Skeleton width={58} height={10} r={5} style={styles.mt4} />
            </SkeletonGroup>
          ) : live ? (
            <>
              <View style={styles.countRow}>
                <View style={styles.liveDot} />
                <Text variant="v2Body" color="ink" numberOfLines={1} style={[styles.count, { fontFamily: fontFamily.bodyBlackItalic }]} maxFontSizeMultiplier={1}>
                  {live.count}
                </Text>
                <View style={styles.avatars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  {live.avatars.slice(0, narrow ? 2 : 3).map((a, i) => (
                    <View key={a.initials} style={[styles.avatar, { backgroundColor: a.color, marginLeft: i ? -7 : 0, zIndex: 3 - i }]}>
                      <Text variant="v2SmallBold" color="onBlue" style={styles.avatarText} maxFontSizeMultiplier={1}>
                        {a.initials}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
              <Text variant="v2SmallBold" color="ink" numberOfLines={1} style={styles.liveLabel} maxFontSizeMultiplier={1}>
                {live.label}
              </Text>
            </>
          ) : null}
        </View>
        <View style={[styles.arrow, narrow && styles.arrowNarrow]}>
          <Ionicons name="arrow-forward" size={narrow ? 16 : 18} color={jt.lime} />
        </View>
      </View>

      {/* Notches where the stub tears off (page background showing through). */}
      <View style={[styles.notch, { left: -NOTCH }]} pointerEvents="none" />
      <View style={[styles.notch, { right: -NOTCH }]} pointerEvents="none" />
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  mt4: { marginTop: 4 },
  card: { height: ACTION_CARD_H, borderRadius: 22, overflow: 'hidden', backgroundColor: jt.blue, boxShadow: `0px 10px 24px ${jt.shadow16}` },
  top: { height: TOP_H, padding: 14, justifyContent: 'space-between' },
  outline: { position: 'absolute', left: 6, right: 6, top: 6, bottom: 0, borderWidth: 1.5, borderBottomWidth: 0, borderTopLeftRadius: 17, borderTopRightRadius: 17 },
  outlineLime: { borderColor: jt.lime },
  outlineSoft: { borderColor: jt.white60 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  value: { fontSize: 28, lineHeight: 30 },
  kicker: { fontSize: 9, lineHeight: 12, letterSpacing: 1.6, marginTop: 2 },
  iconTile: { width: 32, height: 32, borderRadius: 9, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  bottomText: { gap: 2 },
  title: { fontSize: 21, lineHeight: 22, letterSpacing: 0.2 },
  desc: { fontSize: 11.5, lineHeight: 15 },
  stub: { height: STUB_H, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 14, paddingRight: 10 },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: jt.danger, boxShadow: `0px 0px 0px 3px ${colors.dangerTint}` },
  count: { fontSize: 19, lineHeight: 22, flexShrink: 0 },
  avatars: { flexDirection: 'row', marginLeft: 3 },
  avatar: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: jt.white },
  avatarText: { fontSize: 7.5, lineHeight: 9 },
  liveLabel: { fontSize: 10.5, lineHeight: 13, marginTop: 1 },
  arrow: { width: 38, height: 38, borderRadius: 19, backgroundColor: jt.blue, alignItems: 'center', justifyContent: 'center' },
  arrowNarrow: { width: 34, height: 34, borderRadius: 17 },
  notch: { position: 'absolute', top: TOP_H - NOTCH, width: NOTCH * 2, height: NOTCH * 2, borderRadius: NOTCH, backgroundColor: colors.coolWhite },
});
