import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Brand, BrandMark } from './Brand';
import { MeshBackground } from './MeshBackground';
import { colors } from '../theme/colors';

/** First screen after launch: the same mark, wordmark and wash as the rest of the app. */
export function SplashScreen() {
  return (
    <View style={styles.root}>
      <MeshBackground />
      <View style={styles.center}>
        <Svg width={280} height={280} style={styles.rings} pointerEvents="none">
          {[52, 78, 104, 130].map(radius => (
            <Circle key={radius} cx={140} cy={140} r={radius} fill="none" stroke="rgba(24,84,199,0.1)" strokeWidth={1} />
          ))}
        </Svg>
        <BrandMark size={96} />
        <View style={styles.word}>
          <Brand height={28} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  rings: { position: 'absolute' },
  word: { marginTop: 22 },
});
