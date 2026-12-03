import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors, fontFamily } from '@/theme';

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'organise';

const INK = colors.ink;
const LIME = colors.lime;
const WHITE = colors.surface;
const SW = 3; // outline weight, same on every illustration

/**
 * Home action-card illustrations: flat navy outlines with lime fills, one
 * style across all four, each showing what the card does at a glance.
 */
export const ActionArt = memo(function ActionArt({ kind, size = 66 }: { kind: ActionArtKind; size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size * 0.9 }}>
      <Svg width={size} height={size * 0.9} viewBox="0 0 100 90">
        {kind === 'join' && <TrophyJoin />}
        {kind === 'challenge' && <Versus />}
        {kind === 'players' && <PlayerSearch />}
        {kind === 'organise' && <FixtureBoard />}
      </Svg>
    </View>
  );
});

/** Join Tournament: trophy + "join" plus badge. */
function TrophyJoin() {
  return (
    <>
      <Path d="M27 18 H15 Q13 38 31 42" stroke={INK} strokeWidth={SW} fill="none" strokeLinecap="round" />
      <Path d="M73 18 H85 Q87 38 69 42" stroke={INK} strokeWidth={SW} fill="none" strokeLinecap="round" />
      <Path d="M27 10 H73 V30 Q73 54 50 58 Q27 54 27 30 Z" fill={LIME} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <Path d="M50 22 L53.5 29 L61 30 L55.5 35 L57 42.5 L50 39 L43 42.5 L44.5 35 L39 30 L46.5 29 Z" fill={INK} />
      <Rect x="45" y="58" width="10" height="11" fill={INK} />
      <Rect x="33" y="69" width="34" height="11" rx="3" fill={INK} />
      <Circle cx="82" cy="70" r="12" fill={LIME} stroke={INK} strokeWidth={SW} />
      <Path d="M82 64 V76 M76 70 H88" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
    </>
  );
}

const JERSEY = 'M8 2 L15 0 Q20 6 25 0 L32 2 L40 12 L33 18 L31 15 L31 44 L9 44 L9 15 L7 18 L0 12 Z';

/** Challenge: two team jerseys facing off with a VS badge. */
function Versus() {
  return (
    <>
      <G transform="translate(2 30)">
        <Path d={JERSEY} fill={INK} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <Path d="M14 22 H26" stroke={LIME} strokeWidth={3} strokeLinecap="round" />
      </G>
      <G transform="translate(58 30)">
        <Path d={JERSEY} fill={LIME} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <Path d="M14 22 H26" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      </G>
      <Circle cx="50" cy="28" r="15" fill={INK} stroke={WHITE} strokeWidth={3} />
      <SvgText x="50" y="33.5" textAnchor="middle" fontSize="15" fontWeight="900" fontFamily={fontFamily.bodyBlack} fill={LIME}>
        VS
      </SvgText>
    </>
  );
}

/** Find Players: a player with a magnifying glass. */
function PlayerSearch() {
  return (
    <>
      <Circle cx="36" cy="24" r="12" fill={LIME} stroke={INK} strokeWidth={SW} />
      <Path d="M12 84 Q12 46 36 46 Q60 46 60 84 Z" fill={LIME} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <Line x1="76" y1="66" x2="90" y2="82" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <Circle cx="66" cy="54" r="17" fill={WHITE} stroke={INK} strokeWidth={4.5} />
      <Circle cx="66" cy="50" r="5" fill={INK} />
      <Path d="M57 64 Q66 55 75 64" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
    </>
  );
}

/** Organise: clipboard with a fixture bracket and schedule lines. */
function FixtureBoard() {
  return (
    <>
      <Rect x="20" y="10" width="60" height="76" rx="7" fill={LIME} stroke={INK} strokeWidth={SW} />
      <Rect x="36" y="4" width="28" height="13" rx="4" fill={INK} />
      <Path d="M30 28 H42 V38 H54 M30 48 H42 V38" stroke={INK} strokeWidth={2.6} fill="none" strokeLinejoin="round" />
      <Circle cx="60" cy="38" r="5.5" fill={INK} />
      <Path d="M30 62 H70 M30 72 H58" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
    </>
  );
}
