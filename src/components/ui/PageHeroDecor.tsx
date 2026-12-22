import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

/** Shared right-side header art used on portal page heroes. */
export function PageHeroDecor({isIcon=true}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.glow} />
      <Svg width={240} height={200} style={styles.rings}>
        {[36, 58, 80, 102, 124, 146, 168].map(radius => (
          <Circle key={radius} cx={210} cy={28} r={radius} fill="none" stroke="rgba(24,84,199,0.09)" strokeWidth={1} />
        ))}
      </Svg>
      {isIcon &&
      <Svg width={132} height={92} viewBox="0 0 132 92" style={styles.art}>
        <Line x1="66" y1="20" x2="26" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
        <Line x1="66" y1="20" x2="66" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
        <Line x1="66" y1="20" x2="106" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
        <Line x1="26" y1="62" x2="12" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
        <Line x1="26" y1="62" x2="40" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
        <Line x1="106" y1="62" x2="120" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
        <Circle cx="66" cy="20" r="8" fill="#1854C7" />
        <Circle cx="26" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
        <Circle cx="66" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
        <Circle cx="106" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
        <Circle cx="12" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
        <Circle cx="40" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
        <Circle cx="120" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      </Svg>
}
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    right: -60,
    top: -90,
    backgroundColor: 'rgba(115, 201, 255, 0.22)',
  },
  rings: { position: 'absolute', right: -36, top: -36 },
  art: { position: 'absolute', right: 12, top: 16, opacity: 0.95 },
});
