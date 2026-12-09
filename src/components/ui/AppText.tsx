import { Text, type TextProps, type TextStyle } from 'react-native';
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

export function AppText({ weight = 'regular', serif, style, ...rest }: Props) {
  const fontStyle: TextStyle = {
    fontFamily: serif ? fonts.serif : family[weight],
  };
  return <Text {...rest} style={[fontStyle, style]} />;
}
