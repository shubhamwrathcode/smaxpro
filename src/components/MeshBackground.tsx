import { StyleSheet } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme/colors';

/** The v5 auth-page wash: soft violet, blue and rose radials on #fafbfd. */
export function MeshBackground() {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="meshViolet" cx="100%" cy="0%" r="70%">
          <Stop offset="0" stopColor="#a78bfa" stopOpacity="0.2" />
          <Stop offset="0.6" stopColor="#a78bfa" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="meshBlue" cx="0%" cy="100%" r="65%">
          <Stop offset="0" stopColor="#60a5fa" stopOpacity="0.18" />
          <Stop offset="0.6" stopColor="#60a5fa" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="meshRose" cx="70%" cy="110%" r="50%">
          <Stop offset="0" stopColor="#f472b6" stopOpacity="0.12" />
          <Stop offset="0.6" stopColor="#f472b6" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={colors.bg} />
      <Rect width="100%" height="100%" fill="url(#meshViolet)" />
      <Rect width="100%" height="100%" fill="url(#meshBlue)" />
      <Rect width="100%" height="100%" fill="url(#meshRose)" />
    </Svg>
  );
}
