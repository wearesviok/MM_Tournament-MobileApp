import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useFontsReady } from '@/state/fontsReady';
import { ac, fontFamily } from '@/theme';

type Weight = 400 | 500 | 600 | 700 | 800;
const BODY: Record<Weight, string> = {
  400: fontFamily.body,
  500: fontFamily.bodyMedium,
  600: fontFamily.bodySemiBold,
  700: fontFamily.bodyBold,
  800: fontFamily.bodyHeavy,
};
const CONDENSED: Partial<Record<Weight, string>> = { 700: fontFamily.display, 800: fontFamily.displayHeavy };

/** My Account text: Barlow (or Barlow Condensed for dates and big numbers) at an exact size and weight. Navy by default. */
export function AT({
  size,
  w = 400,
  condensed,
  color = ac.navy,
  lh,
  em,
  style,
  ...rest
}: TextProps & {
  size: number;
  w?: Weight;
  condensed?: boolean;
  color?: string;
  lh?: number;
  em?: number;
  style?: TextStyle | TextStyle[] | (TextStyle | false | null | undefined)[];
}) {
  const fonts = useFontsReady();
  const family = (condensed ? CONDENSED[w] : undefined) ?? BODY[w];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        { fontSize: size, color, fontFamily: fonts ? family : undefined },
        !fonts && { fontWeight: String(w) as TextStyle['fontWeight'] },
        lh ? { lineHeight: Math.round(size * lh) } : null,
        em !== undefined ? { letterSpacing: em } : null,
        style,
      ]}
    />
  );
}
