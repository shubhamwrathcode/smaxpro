import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { fonts } from '../../theme/fonts';

type Weight = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';

type Props = TextProps & {
  weight?: Weight;
  serif?: boolean;
};

const family: Record<Weight, string> = {
  regular: fonts.regular,
  medium: fonts.medium,
  semibold: fonts.semibold,
  bold: fonts.bold,
  extrabold: fonts.extrabold,
};

/**
 * Plus Jakarta's real descender is 22% of the size, Instrument Serif's is 31%.
 * A line height near the font size lets g / y paint into the line below on Android.
 */
function roomForDescenders(style: StyleProp<TextStyle> | undefined, serif: boolean | undefined): TextStyle {
  const flat = StyleSheet.flatten(style) || {};
  const size = typeof flat.fontSize === 'number' ? flat.fontSize : 0;
  if (size < 20) return {};
  const min = Math.ceil(size * (serif ? 1.45 : 1.4));
  const current = typeof flat.lineHeight === 'number' ? flat.lineHeight : 0;
  if (current >= min) return {};
  return { lineHeight: min, includeFontPadding: false };
}

export function AppText({ weight = 'regular', serif, style, ...rest }: Props) {
  const fontStyle: TextStyle = {
    fontFamily: serif ? fonts.serif : family[weight],
  };
  return <Text {...rest} style={[fontStyle, style, roomForDescenders(style, serif)]} />;
}
