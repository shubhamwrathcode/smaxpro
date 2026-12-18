import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { fonts } from '../../theme/fonts';
import { AppText } from './AppText';

/** Cursive word with the same navy-to-sky gradient the website uses on serif text. */
export function GradientSerif({ text, size }: { text: string; size: number }) {
  const gradId = `serif-${useId().replace(/:/g, '')}`;
  const [width, setWidth] = useState(0);
  // Italic g hangs below the baseline and past the right edge of its box.
  const padX = Math.ceil(size * 0.28);
  const baseline = Math.ceil(size * 1.02);
  const height = baseline + Math.ceil(size * 0.48);
  return (
    <View style={{ height, overflow: 'visible' }}>
      <AppText
        serif
        style={[styles.measure, { fontSize: size }]}
        onLayout={event => {
          const next = Math.ceil(event.nativeEvent.layout.width + padX);
          setWidth(current => (current === next ? current : next));
        }}>
        {text || ' '}
      </AppText>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="0.36">
              <Stop offset="0" stopColor="#102244" />
              <Stop offset="0.52" stopColor="#1854C7" />
              <Stop offset="0.82" stopColor="#4aa8f0" />
              <Stop offset="1" stopColor="#73C9FF" />
            </LinearGradient>
          </Defs>
          <SvgText fill={`url(#${gradId})`} fontFamily={fonts.serif} fontSize={size} x={0} y={baseline}>
            {text}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', opacity: 0 },
});
