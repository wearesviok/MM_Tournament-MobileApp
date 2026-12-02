import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '@/theme';
import { LOGO_ASPECT, LOGO_BAR, LOGO_MAIDAAN, LOGO_MERA, LOGO_SPOT, LOGO_VIEWBOX } from './logoPaths';

/**
 * MERA MAIDAAN wordmark (vector, font-independent so it renders before fonts load).
 * Underline = halfway line + centre spot.
 */
export function Logo({ width, color = colors.lime }: { width: number; color?: string }) {
  return (
    <Svg width={width} height={width / LOGO_ASPECT} viewBox={LOGO_VIEWBOX} accessibilityRole="image" accessibilityLabel="Mera Maidaan">
      <Path d={LOGO_MERA} fill={color} />
      <Path d={LOGO_MAIDAAN} fill={color} />
      <Path d={LOGO_BAR} fill={color} />
      <Circle cx={LOGO_SPOT.cx} cy={LOGO_SPOT.cy} r={LOGO_SPOT.r} fill="none" stroke={color} strokeWidth={LOGO_SPOT.strokeWidth} />
    </Svg>
  );
}

export { LOGO_ASPECT };
