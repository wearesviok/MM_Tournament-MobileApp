import { memo } from 'react';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Sport } from '@/data/types';
import { colors, fontFamily } from '@/theme';

const INK = colors.ink;
const LIME = colors.lime;
const WHITE = colors.surface;

/**
 * Club card art: an ink sport silhouette with a lime swoosh, drawn for a
 * 200×110 panel (scaled to fit). One style for every sport.
 */
export const ClubArt = memo(function ClubArt({ sport, width, height }: { sport: Sport; width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 200 110" preserveAspectRatio="xMidYMax meet">
      {/* lime swoosh */}
      <Path d="M28 112 Q78 50 150 20" stroke={LIME} strokeWidth={9} fill="none" strokeLinecap="round" />
      {sport === 'cricket' && <Batter />}
      {sport === 'football' && <FootballDuo />}
      {(sport === 'badminton' || sport === 'pickleball') && <RacketPlayer paddle={sport === 'pickleball'} />}
      {sport === 'cycling' && <Rider />}
      {sport !== 'cricket' && sport !== 'football' && sport !== 'badminton' && sport !== 'pickleball' && sport !== 'cycling' && <RacketPlayer paddle />}
    </Svg>
  );
});

function Batter() {
  return (
    <G>
      {/* bat (lime with ink outline) raised over the shoulder */}
      <Path d="M112 44 L148 6" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <Path d="M126 30 L150 4" stroke={INK} strokeWidth={11} strokeLinecap="round" />
      <Path d="M127 29 L149 5" stroke={LIME} strokeWidth={6} strokeLinecap="round" />
      {/* helmet + grille */}
      <Path d="M86 22 Q86 8 100 8 Q114 8 114 22 Z" fill={INK} />
      <Rect x="84" y="20" width="32" height="5" rx="2" fill={INK} />
      <Path d="M90 26 V36 M96 26 V36 M102 26 V36 M108 26 V36" stroke={INK} strokeWidth={2.4} />
      {/* body, arms to the grip, legs */}
      <Path d="M84 46 Q84 38 100 38 Q116 38 116 46 V78 H84 Z" fill={INK} />
      <Path d="M114 44 L120 50 L114 54" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx="116" cy="46" r="6" fill={WHITE} stroke={INK} strokeWidth={2.4} />
      <Rect x="86" y="76" width="12" height="36" fill={INK} />
      <Rect x="102" y="76" width="12" height="36" fill={INK} />
    </G>
  );
}

function FootballDuo() {
  const player = (x: number, s: number, num?: string) => (
    <G transform={`translate(${x} ${110 - 110 * s}) scale(${s})`}>
      <Circle cx="0" cy="22" r="13" fill={INK} />
      <Path d="M-30 112 V64 Q-30 42 0 40 Q30 42 30 64 V112 Z" fill={INK} stroke={colors.limeTint} strokeWidth={3} />
      <Rect x="-38" y="56" width="10" height="36" rx="5" fill={INK} />
      <Rect x="28" y="56" width="10" height="36" rx="5" fill={INK} />
      {num && (
        <SvgText x="0" y="78" textAnchor="middle" fontSize="22" fontWeight="900" fontFamily={fontFamily.bodyBlack} fill={WHITE}>
          {num}
        </SvgText>
      )}
    </G>
  );
  return (
    <>
      {player(96, 0.84)}
      {player(132, 1, '10')}
    </>
  );
}

function RacketPlayer({ paddle }: { paddle: boolean }) {
  return (
    <G>
      {/* racket / paddle raised */}
      <Path d="M118 40 L132 18" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      {paddle ? (
        <Rect x="124" y="-2" width="20" height="24" rx="9" fill={LIME} stroke={INK} strokeWidth={3} transform="rotate(30 134 10)" />
      ) : (
        <Circle cx="136" cy="10" r="11" fill={LIME} stroke={INK} strokeWidth={3} />
      )}
      <Circle cx="100" cy="22" r="11" fill={INK} />
      <Path d="M86 48 Q86 38 100 38 Q114 38 114 48 V80 H86 Z" fill={INK} />
      <Path d="M112 44 L120 40" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <Path d="M88 46 L76 60" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <Path d="M90 78 L82 112 M110 78 L118 112" stroke={INK} strokeWidth={11} strokeLinecap="round" />
    </G>
  );
}

function Rider() {
  return (
    <G>
      <Circle cx="70" cy="86" r="18" fill="none" stroke={INK} strokeWidth={5} />
      <Circle cx="140" cy="86" r="18" fill="none" stroke={INK} strokeWidth={5} />
      <Path d="M70 86 L98 86 L120 58 L88 58 Z M120 58 L140 86 M116 50 L128 50" stroke={INK} strokeWidth={4} fill="none" strokeLinejoin="round" />
      <Circle cx="110" cy="22" r="10" fill={INK} />
      <Path d="M96 56 Q100 36 112 34 L124 48" stroke={INK} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M96 56 L104 74 L98 86" stroke={LIME} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>
  );
}
