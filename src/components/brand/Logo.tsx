import Svg, { Path } from 'react-native-svg';
import { colors } from '@/theme';
import { LOGO_ASPECT, LOGO_PATH, LOGO_VIEWBOX } from './logoPaths';

/**
 * Official Mera Maidaan logo (assets/brand/mera-maidaan-logo.svg), vector so
 * it renders before fonts load. Lime on navy; navy on white.
 */
export function Logo({ width, color = colors.lime }: { width: number; color?: string }) {
  return (
    <Svg width={width} height={width / LOGO_ASPECT} viewBox={LOGO_VIEWBOX} accessibilityRole="image" accessibilityLabel="Mera Maidaan">
      <Path d={LOGO_PATH} fill={color} fillRule="evenodd" />
    </Svg>
  );
}

export { LOGO_ASPECT };
