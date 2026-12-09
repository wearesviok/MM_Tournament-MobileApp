import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { palette } from '@/theme';
import type { Kit } from './kits';
import type { AthleteBody, AthleteFace, AthleteLook, SkinTone } from './looks';

/**
 * Flat-vector body parts for AthleteFigure: no outlines, two-tone shading
 * (a darker band on the right of each shape). Every part has its own small
 * coordinate box so the figure can rotate it around a joint.
 */

export const W = 160;
export const H = 320;

/** Head box on the canvas; face centre (40, 42), neck pivot (40, 78) inside it. */
export const HEAD = { x: 40, y: 8, w: 80, h: 90, px: 40, py: 78 };
export const EYE = 8;
export const EYES = { left: { x: 33, y: 45 }, right: { x: 47, y: 45 } };
/** Arm box: shoulder pivot at (45, 8), hand at (45, 80); wide enough for a bat or racket. */
export const ARM = { w: 90, h: 150, px: 45, py: 8 };
/** Leg box: hip pivot at (15, 4); the sole sits at y 120. */
export const LEG = { w: 30, h: 124, px: 15, py: 4 };
export const HIP_Y = 192;

export const JOINTS: Record<AthleteBody, { shoulders: [number, number]; hips: [number, number]; shoulderY: number }> = {
  male: { shoulders: [57, 103], hips: [69, 91], shoulderY: 89 },
  female: { shoulders: [61, 99], hips: [70, 90], shoulderY: 89 },
};

/** Ball / shuttle box. Rest spot: by the right foot. */
export const BALL = { x: 100, y: 286, size: 24 };

const INK = '#1B1B2F';
const LIP = '#5A1F1F';
const MOUTH = '#6E2323';
const WHITE = palette.white;
const NAVY = palette.navy900;
const LIME = palette.lime500;

const TORSO: Record<AthleteBody, string> = {
  male: 'M 54 92 Q 56 84 68 82 L 92 82 Q 104 84 106 92 L 108 160 Q 80 166 52 160 Z',
  female: 'M 58 92 Q 60 84 70 82 L 90 82 Q 100 84 102 92 L 101 124 Q 99 136 103 160 Q 80 166 57 160 Q 61 136 59 124 Z',
};
const HIPS: Record<AthleteBody, string> = {
  male: 'M 56 150 L 104 150 L 106 198 L 82 198 L 80 186 L 78 198 L 54 198 Z',
  female: 'M 58 150 L 102 150 L 104 198 L 82 198 L 80 186 L 78 198 L 56 198 Z',
};

const useClip = (name: string) => `${name}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

/** Neck, shorts / waist and shirt, on the full canvas. */
export function TorsoSvg({ body, kit, skin, width }: { body: AthleteBody; kit: Kit; skin: SkinTone; width: number }) {
  const shirt = useClip('shirt');
  const hips = useClip('hips');
  const torso = TORSO[body];
  return (
    <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        <ClipPath id={shirt}>
          <Path d={torso} />
        </ClipPath>
        <ClipPath id={hips}>
          <Path d={HIPS[body]} />
        </ClipPath>
      </Defs>
      <Rect x={74} y={64} width={12} height={24} rx={5} fill={skin.base} />
      <Ellipse cx={80} cy={70} rx={6} ry={2.5} fill={skin.shade} />

      <Path d={HIPS[body]} fill={kit.bottom} />
      <G clipPath={`url(#${hips})`}>
        <Rect x={92} y={150} width={20} height={50} fill={kit.bottomShade} />
        {kit.stripe && (
          <>
            <Rect x={54} y={150} width={3} height={50} fill={kit.stripe} />
            <Rect x={103} y={150} width={3} height={50} fill={kit.stripe} />
          </>
        )}
      </G>

      <Path d={torso} fill={kit.top} />
      <G clipPath={`url(#${shirt})`}>
        <Polygon points="88,78 120,78 120,170 96,170" fill={kit.topShade} />
        {kit.pattern === 'sash' && (
          <>
            <Polygon points="40,150 120,96 120,108 40,162" fill={kit.trim} />
            <Polygon points="40,166 120,112 120,115 40,169" fill={WHITE} opacity={0.85} />
          </>
        )}
        {kit.pattern === 'panel' && (
          <>
            <Rect x={48} y={80} width={9} height={90} fill={kit.trim} />
            <Rect x={103} y={80} width={9} height={90} fill={kit.trim} />
          </>
        )}
        {kit.pattern === 'chest' && (
          <>
            <Rect x={40} y={104} width={80} height={5} fill={kit.trim} />
            <Rect x={40} y={110} width={80} height={2.5} fill={kit.accent} />
          </>
        )}
        <Rect x={40} y={156} width={80} height={10} fill={kit.trim} opacity={0.25} />
      </G>
      {kit.collar === 'v' && (
        <>
          <Path d="M 72 82 L 80 94 L 88 82 Z" fill={skin.base} />
          <Path d="M 70 82 L 80 95 L 90 82" fill="none" stroke={kit.trim} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        </>
      )}
      {kit.collar === 'polo' && (
        <>
          <Path d="M 75 82 L 80 91 L 85 82 Z" fill={skin.base} />
          <Path d="M 69 80 L 79 81 L 76 90 Z" fill={kit.trim} />
          <Path d="M 91 80 L 81 81 L 84 90 Z" fill={kit.trim} />
        </>
      )}
      {kit.collar === 'crew' && <Path d="M 72 82 Q 80 88 88 82" fill="none" stroke={kit.trim} strokeWidth={3} strokeLinecap="round" />}
      <Circle cx={68} cy={100} r={4} fill={kit.trim} />
      <Circle cx={68} cy={100} r={1.8} fill={kit.accent === kit.top ? WHITE : kit.accent} />
    </Svg>
  );
}

/** One leg, drawn as the right leg (toe out to the right); `mirror` flips it for the left. */
export function LegSvg({ kit, skin, width, mirror }: { kit: Kit; skin: SkinTone; width: number; mirror?: boolean }) {
  return (
    <Svg width={width} height={(width * LEG.h) / LEG.w} viewBox={`0 0 ${LEG.w} ${LEG.h}`}>
      <G transform={mirror ? `translate(${LEG.w} 0) scale(-1 1)` : undefined}>
        {kit.legs === 'shorts' ? (
          <>
            <Path d="M 6 28 L 24 28 L 22 66 L 21 100 L 9 100 L 8 66 Z" fill={skin.base} />
            <Path d="M 18 28 L 24 28 L 22 66 L 21 100 L 17 100 Z" fill={skin.shade} />
            <Path d="M 4 0 L 26 0 L 26.5 30 L 3.5 30 Z" fill={kit.bottom} />
            <Path d="M 19 0 L 26 0 L 26.5 30 L 19 30 Z" fill={kit.bottomShade} />
            {kit.stripe && <Rect x={24} y={0} width={2.5} height={30} fill={kit.stripe} />}
          </>
        ) : (
          <>
            <Path d="M 4 0 L 26 0 L 24.5 106 L 5.5 106 Z" fill={kit.bottom} />
            <Path d="M 19 0 L 26 0 L 24.5 106 L 19 106 Z" fill={kit.bottomShade} />
            {kit.stripe && <Line x1={25} y1={2} x2={23.8} y2={104} stroke={kit.stripe} strokeWidth={2} />}
          </>
        )}
        {kit.socksHigh ? (
          <>
            <Rect x={8} y={68} width={14} height={38} rx={3} fill={kit.socks} />
            {kit.sockBand && <Rect x={8} y={72} width={14} height={4} fill={kit.sockBand} />}
          </>
        ) : (
          kit.legs === 'shorts' && <Rect x={8.5} y={96} width={13} height={10} rx={3} fill={kit.socks} />
        )}
        {kit.pads && (
          <>
            <Rect x={4.5} y={54} width={21} height={52} rx={6} fill={WHITE} />
            <Rect x={18} y={54} width={7.5} height={52} rx={4} fill="#DCE2EC" />
            {[11, 15].map((x) => (
              <Line key={x} x1={x} y1={58} x2={x} y2={102} stroke="#CDD4E1" strokeWidth={1.2} />
            ))}
            {[62, 80, 96].map((y) => (
              <Rect key={y} x={3.5} y={y} width={23} height={3} rx={1.5} fill={NAVY} />
            ))}
          </>
        )}
        <Path d="M 6 104 L 22 104 Q 28 106 29 113 L 29 117 L 4 117 L 4 109 Q 4 104 6 104 Z" fill={kit.shoes} />
        <Rect x={4} y={116} width={25} height={4} rx={2} fill={kit.sole} />
      </G>
    </Svg>
  );
}

/** One arm hanging from the shoulder; the right arm also holds the kit's racket / bat / paddle. */
export function ArmSvg({ kit, skin, width, holds }: { kit: Kit; skin: SkinTone; width: number; holds?: boolean }) {
  const long = kit.sleeve === 'long';
  return (
    <Svg width={width} height={(width * ARM.h) / ARM.w} viewBox={`0 0 ${ARM.w} ${ARM.h}`}>
      <Path d="M 38.5 26 L 51.5 26 L 50.5 76 L 39.5 76 Z" fill={skin.base} />
      <Path d="M 46.5 26 L 51.5 26 L 50.5 76 L 46.5 76 Z" fill={skin.shade} />
      {long ? (
        <Path d="M 36 8 Q 36 0 45 0 Q 54 0 54 8 L 53 74 L 37 74 Z" fill={kit.top} />
      ) : (
        <Path d="M 36 8 Q 36 0 45 0 Q 54 0 54 8 L 54 30 L 36 30 Z" fill={kit.top} />
      )}
      <Path d={long ? 'M 47 1 Q 54 2 54 8 L 53 74 L 47 74 Z' : 'M 47 1 Q 54 2 54 8 L 54 30 L 47 30 Z'} fill={kit.topShade} />
      <Rect x={36} y={long ? 70 : 27} width={18} height={3.5} fill={kit.trim} />
      {holds && kit.prop && <Prop kind={kit.prop} />}
      <Circle cx={45} cy={80} r={6.5} fill={skin.base} />
      <Path d="M 41 83 Q 45 86 49 83" fill="none" stroke={skin.shade} strokeWidth={1.2} strokeLinecap="round" />
    </Svg>
  );
}

function Prop({ kind }: { kind: NonNullable<Kit['prop']> }) {
  switch (kind) {
    case 'bat':
      return (
        <>
          <Rect x={43.5} y={74} width={3} height={22} rx={1.5} fill="#2B2B33" />
          <Path d="M 40 95 L 50 95 L 51 142 Q 45 146 39 142 Z" fill="#E9C98B" />
          <Path d="M 46 95 L 50 95 L 51 142 Q 48.5 144 46 144 Z" fill="#CFA96A" />
        </>
      );
    case 'racket':
      return (
        <>
          <Rect x={43.8} y={74} width={2.4} height={30} fill={NAVY} />
          <Rect x={43.2} y={74} width={3.6} height={12} rx={1.5} fill={LIME} />
          <Ellipse cx={45} cy={120} rx={11} ry={15} fill={WHITE} fillOpacity={0.15} stroke={NAVY} strokeWidth={2.6} />
          {[-6, -2, 2, 6].map((d) => (
            <Line key={`v${d}`} x1={45 + d} y1={107} x2={45 + d} y2={133} stroke={WHITE} strokeWidth={0.8} opacity={0.8} />
          ))}
          {[-8, -3, 2, 7].map((d) => (
            <Line key={`h${d}`} x1={35.5} y1={120 + d} x2={54.5} y2={120 + d} stroke={WHITE} strokeWidth={0.8} opacity={0.8} />
          ))}
        </>
      );
    case 'paddle':
      return (
        <>
          <Rect x={43} y={74} width={4} height={18} rx={1.5} fill={NAVY} />
          <Rect x={34.5} y={89} width={21} height={27} rx={9} fill={LIME} />
          <Rect x={45} y={89} width={10.5} height={27} rx={6} fill="#B4D600" />
        </>
      );
    default:
      return null;
  }
}

/** Ball for the kit's sport (football, cricket ball, shuttlecock, pickleball). */
export function BallSvg({ kind, size }: { kind: 'football' | 'cricket' | 'shuttle' | 'pickle'; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'football' && (
        <>
          <Circle cx={12} cy={12} r={10.5} fill={WHITE} />
          <Path d="M 12 1.5 A 10.5 10.5 0 0 1 12 22.5 A 7 10.5 0 0 0 12 1.5 Z" fill="#D8DEEA" />
          <Polygon points="12,8 15.8,10.8 14.3,15.2 9.7,15.2 8.2,10.8" fill={INK} />
          <Path d="M 12 8 L 12 2 M 15.8 10.8 L 21.5 9 M 14.3 15.2 L 17.5 20.5 M 9.7 15.2 L 6.5 20.5 M 8.2 10.8 L 2.5 9" stroke={INK} strokeWidth={1.1} />
        </>
      )}
      {kind === 'cricket' && (
        <>
          <Circle cx={12} cy={12} r={5.5} fill="#C8283A" />
          <Path d="M 8.5 8 Q 12 12 8.5 16 M 15.5 8 Q 12 12 15.5 16" stroke={WHITE} strokeWidth={0.9} fill="none" />
        </>
      )}
      {kind === 'pickle' && (
        <>
          <Circle cx={12} cy={12} r={6} fill="#FFD23F" />
          {[
            [10, 10],
            [14, 10],
            [12, 14],
          ].map(([x, y]) => (
            <Circle key={`${x}${y}`} cx={x} cy={y} r={1.1} fill="#C99B00" />
          ))}
        </>
      )}
      {kind === 'shuttle' && (
        <>
          <Path d="M 7 4 L 17 4 L 14 15 L 10 15 Z" fill={WHITE} />
          <Path d="M 12 4 L 17 4 L 14 15 L 12 15 Z" fill="#D8DEEA" />
          <Circle cx={12} cy={17.5} r={3.5} fill={LIME} />
        </>
      )}
    </Svg>
  );
}

/** The 8 × 8 eye; `happy` draws a closed smiling arc. */
export function EyeSvg({ happy, size }: { happy: boolean; size: number }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${EYE} ${EYE}`}>
      {happy ? (
        <Path d="M 1.5 5.5 Q 4 2 6.5 5.5" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      ) : (
        <>
          <Ellipse cx={4} cy={4} rx={2.2} ry={2.8} fill={INK} />
          <Circle cx={4.8} cy={3} r={0.75} fill={WHITE} />
        </>
      )}
    </Svg>
  );
}

export type Mouth = AthleteFace | 'open';

/** Face, hair and headwear (eyes are separate so they can blink). */
export function HeadSvg({ look, kit, skin, mouth, width }: { look: AthleteLook; kit: Kit; skin: SkinTone; mouth: Mouth; width: number }) {
  const cap = kit.headwear?.kind === 'cap';
  return (
    <Svg width={width} height={(width * HEAD.h) / HEAD.w} viewBox={`0 0 ${HEAD.w} ${HEAD.h}`}>
      <HairBack look={look} />
      <Circle cx={22} cy={45} r={5} fill={skin.base} />
      <Circle cx={58} cy={45} r={5} fill={skin.shade} />
      <Ellipse cx={40} cy={42} rx={18} ry={22} fill={skin.base} />
      <Path d="M 48 22.3 A 18 22 0 0 1 48 61.7 A 24 28 0 0 0 48 22.3 Z" fill={skin.shade} opacity={0.6} />
      <Ellipse cx={29} cy={52} rx={3.5} ry={2} fill="#FF7A7A" opacity={0.2} />
      <Ellipse cx={51} cy={52} rx={3.5} ry={2} fill="#FF7A7A" opacity={0.2} />
      {look.beard && (
        <>
          <Path d="M 22 44 Q 23 70 40 71 Q 57 70 58 44 Q 55 59 47 59 Q 40 56 33 59 Q 25 59 22 44 Z" fill={look.hairColor} />
          <Path d="M 33.5 52.5 Q 40 49.5 46.5 52.5 Q 40 53.8 33.5 52.5 Z" fill={look.hairColor} />
        </>
      )}
      <Path d="M 40 47 Q 38.5 51 41.5 51.3" fill="none" stroke={skin.shade} strokeWidth={1.5} strokeLinecap="round" />
      <MouthShape kind={mouth} />
      <Brows look={look} />
      {cap ? (
        <>
          <Sideburns color={look.hairColor} />
          {look.hair === 'braid' && <Braid color={look.hairColor} />}
        </>
      ) : (
        <HairFront look={look} />
      )}
      {kit.headwear && <Headwear kind={kit.headwear.kind} color={kit.headwear.color} shade={kit.headwear.shade} accent={kit.headwear.accent} />}
      {look.face === 'cool' && <Shades />}
    </Svg>
  );
}

function MouthShape({ kind }: { kind: Mouth }) {
  const line = { fill: 'none', stroke: LIP, strokeWidth: 2, strokeLinecap: 'round' as const };
  switch (kind) {
    case 'grin':
      return (
        <>
          <Path d="M 33.5 54 Q 40 64 46.5 54 Z" fill={MOUTH} />
          <Path d="M 35 54.6 L 45 54.6 Q 44.5 56.6 43.5 57 L 36.5 57 Q 35.5 56.6 35 54.6 Z" fill={WHITE} />
        </>
      );
    case 'open':
      return (
        <>
          <Ellipse cx={40} cy={56.5} rx={4} ry={5} fill={MOUTH} />
          <Ellipse cx={40} cy={59.5} rx={2.8} ry={1.6} fill="#E36A6A" />
        </>
      );
    case 'focused':
      return <Path d="M 36 57 Q 40 56 44 57" {...line} />;
    case 'cheeky':
      return <Path d="M 35 56 Q 41 58.5 45.5 53.5" {...line} />;
    default:
      return <Path d="M 34.5 55 Q 40 60 45.5 55" {...line} />;
  }
}

function Brows({ look }: { look: AthleteLook }) {
  if (look.face === 'cool') return null;
  const p = { fill: 'none', stroke: look.hairColor, strokeWidth: 2, strokeLinecap: 'round' as const };
  const [l, r] =
    look.face === 'focused'
      ? ['M 29 38 L 37 40.5', 'M 43 40.5 L 51 38']
      : look.face === 'cheeky'
        ? ['M 29 37.5 Q 33 34.5 37 37.5', 'M 43 40 L 51 39.5']
        : ['M 29 39 Q 33 37 37 39', 'M 43 39 Q 47 37 51 39'];
  return (
    <>
      <Path d={l} {...p} />
      <Path d={r} {...p} />
    </>
  );
}

function Shades() {
  return (
    <>
      <Rect x={25.5} y={40.5} width={13} height={9} rx={3} fill="#0E1630" />
      <Rect x={41.5} y={40.5} width={13} height={9} rx={3} fill="#0E1630" />
      <Path d="M 38.5 44 L 41.5 44" stroke="#0E1630" strokeWidth={1.6} />
      <Path d="M 28 43 L 32 43 M 44 43 L 48 43" stroke={LIME} strokeWidth={1.2} strokeLinecap="round" opacity={0.85} />
    </>
  );
}

function Braid({ color }: { color: string }) {
  return (
    <>
      <G fill={color}>
        <Ellipse cx={58} cy={52} rx={5} ry={5.5} />
        <Ellipse cx={60} cy={61} rx={5} ry={5.5} />
        <Ellipse cx={61} cy={70} rx={5} ry={5.5} />
        <Ellipse cx={61} cy={78} rx={4.5} ry={5} />
      </G>
      <Circle cx={61} cy={83} r={2.4} fill={LIME} />
    </>
  );
}

function Sideburns({ color }: { color: string }) {
  return (
    <>
      <Rect x={21} y={32} width={4} height={10} rx={2} fill={color} />
      <Rect x={55} y={32} width={4} height={10} rx={2} fill={color} />
    </>
  );
}

function Headwear({ kind, color, shade, accent }: { kind: 'cap' | 'visor' | 'headband'; color: string; shade: string; accent: string }) {
  if (kind === 'cap')
    return (
      <>
        <Path d="M 19 36 Q 19 9 40 9 Q 61 9 61 36 Z" fill={color} />
        <Path d="M 46 10 Q 61 13 61 36 L 48 36 Q 50 20 46 10 Z" fill={shade} />
        <Circle cx={40} cy={25} r={3.6} fill={accent} />
        <Path d="M 15 37 Q 40 29 65 37 Q 40 45 15 37 Z" fill={shade} />
      </>
    );
  if (kind === 'visor')
    return (
      <>
        <Path d="M 20.5 29 Q 40 23 59.5 29 L 59.5 34 Q 40 28 20.5 34 Z" fill={color} />
        <Path d="M 17 34 Q 40 26 63 34 Q 40 43 17 34 Z" fill={shade} />
        <Path d="M 30 33 Q 40 31 50 33" stroke={accent} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      </>
    );
  return <Path d="M 20.5 30 Q 40 24 59.5 30 L 59.5 35 Q 40 29 20.5 35 Z" fill={color} />;
}

const FEMALE_FRONT = 'M 21 50 Q 16 13 40 12 Q 64 13 59 50 Q 58 32 52 27 Q 42 35 31 30 Q 24 30 22 38 Z';

function HairBack({ look }: { look: AthleteLook }) {
  const c = look.hairColor;
  switch (look.hair) {
    case 'ponytail':
      return (
        <>
          <Path d="M 52 22 Q 74 24 70 56 Q 68 68 62 74 Q 64 58 58 46 Q 55 36 52 33 Z" fill={c} />
          <Circle cx={56} cy={27} r={3.2} fill={LIME} />
        </>
      );
    case 'bun':
      return <Circle cx={40} cy={10} r={9.5} fill={c} />;
    case 'bob':
      return <Path d="M 17 50 Q 13 10 40 11 Q 67 10 63 50 L 64 64 Q 59 69 53 64 L 55 46 L 25 46 L 27 64 Q 21 69 16 64 Z" fill={c} />;
    default:
      return null;
  }
}

function HairFront({ look }: { look: AthleteLook }) {
  const c = look.hairColor;
  switch (look.hair) {
    case 'short':
      return <Path d="M 21 46 Q 18 14 40 13 Q 62 14 59 46 Q 57 30 50 26 Q 40 31 30 26 Q 23 30 21 46 Z" fill={c} />;
    case 'fade':
      return <Path d="M 22 40 Q 21 12 40 11 Q 59 12 58 40 L 56 33 Q 53 24 45 23 L 35 23 Q 27 24 24 33 Z" fill={c} />;
    case 'curly':
      return (
        <G fill={c}>
          <Path d="M 22 40 Q 23 22 40 20 Q 57 22 58 40 Q 49 31 40 32 Q 31 31 22 40 Z" />
          <Circle cx={24} cy={35} r={6.5} />
          <Circle cx={28} cy={25} r={7} />
          <Circle cx={36} cy={18} r={7.5} />
          <Circle cx={46} cy={18} r={7.5} />
          <Circle cx={54} cy={25} r={7} />
          <Circle cx={57} cy={35} r={6.5} />
          <Circle cx={40} cy={23} r={7} />
        </G>
      );
    case 'spiky':
      return <Path d="M 21 42 L 20 26 L 27 29 L 27 14 L 34 22 L 40 9 L 46 22 L 53 14 L 53 29 L 60 26 L 59 42 Q 53 30 40 30 Q 27 30 21 42 Z" fill={c} />;
    case 'bob':
      return <Path d="M 21 41 Q 22 14 40 13 Q 58 14 59 41 Q 52 30 44 31 L 40 27 L 36 31 Q 28 30 21 41 Z" fill={c} />;
    case 'bun':
      return (
        <>
          <Path d={FEMALE_FRONT} fill={c} />
          <Ellipse cx={40} cy={17} rx={4.5} ry={1.8} fill={LIME} />
        </>
      );
    case 'braid':
      return (
        <>
          <Path d={FEMALE_FRONT} fill={c} />
          <Braid color={c} />
        </>
      );
    default:
      return <Path d={FEMALE_FRONT} fill={c} />;
  }
}
