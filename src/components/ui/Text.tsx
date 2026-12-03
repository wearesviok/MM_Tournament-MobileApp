import { Text as RNText, type TextProps } from 'react-native';
import { useFontsReady } from '@/state/fontsReady';
import { colors, typography, type ColorToken, type TypographyVariant } from '@/theme';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorToken;
  align?: 'left' | 'center' | 'right';
};

/** The only text primitive. All type comes from theme tokens. */
export function Text({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  const fontsReady = useFontsReady();
  const v = typography[variant];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        v,
        // Until custom fonts load, fall back to the system font instead of an unknown family.
        !fontsReady && { fontFamily: undefined, fontWeight: /Bold|Black/.test(v.fontFamily) ? '700' : '400' },
        { color: colors[color] },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}
