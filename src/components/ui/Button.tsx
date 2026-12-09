import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size = 'md' | 'lg';
type Tone = 'public' | 'portal';

const ButtonToneContext = createContext<Tone>('public');

/** Member area buttons match `.px .btn` on the website. Auth screens stay on the public style. */
export function PortalButtons({ children }: { children: ReactNode }) {
  return <ButtonToneContext.Provider value="portal">{children}</ButtonToneContext.Provider>;
}

type Props = {
  children: ReactNode;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  block,
  loading,
  disabled,
  style,
}: Props) {
  const tone = useContext(ButtonToneContext);
  const portal = tone === 'portal';
  const off = disabled || loading;
  const height = size === 'lg' ? 50 : 42;
  const radius = portal ? height / 2 : size === 'lg' ? 13 : 11;
  const gradId = `btn-${useId().replace(/:/g, '')}`;
  const [box, setBox] = useState({ width: 0, height });
  const tilt = box.width * Math.tan((20 * Math.PI) / 180);

  return (
    <View style={[block && styles.block, { borderRadius: radius }, style]}>
      {variant !== 'ghost' && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: radius }, variant === 'primary' ? (portal ? styles.shadowPortal : styles.shadow) : styles.shadowFlat]}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!off, busy: !!loading }}
        disabled={off}
        android_ripple={null}
        onPress={onPress}
        onLayout={event => {
          const { width, height: measured } = event.nativeEvent.layout;
          setBox(current => (current.width === width && current.height === measured ? current : { width, height: measured }));
        }}
        style={({ pressed }) => [
          styles.face,
          { height, borderRadius: radius, opacity: off ? 0.55 : pressed ? 0.92 : 1 },
          pressed && !off && styles.pressed,
          variant === 'secondary' && (portal ? styles.secondaryPortal : styles.secondary),
          variant === 'ghost' && styles.ghost,
        ]}>
        {variant === 'primary' && box.width > 0 && (
          <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              {portal ? (
                <LinearGradient id={gradId} x1="0" y1="0" x2={box.width} y2={tilt} gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor="#102244" />
                  <Stop offset="0.4" stopColor="#102244" />
                  <Stop offset="0.7" stopColor="#1854C7" />
                  <Stop offset="1" stopColor="#4aa8f0" />
                </LinearGradient>
              ) : (
                <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#2563eb" />
                  <Stop offset="0.55" stopColor="#4f46e5" />
                  <Stop offset="1" stopColor="#7c3aed" />
                </LinearGradient>
              )}
            </Defs>
            <Rect x={0} y={0} width={box.width} height={box.height} rx={radius} ry={radius} fill={`url(#${gradId})`} />
          </Svg>
        )}
        <View style={styles.labelRow}>
          {loading && (
            <ActivityIndicator
              color={variant === 'primary' ? colors.white : colors.primary}
              size="small"
              style={styles.spinner}
            />
          )}
          {typeof children === 'string' ? (
            <AppText weight="semibold" style={[styles.label, size === 'lg' && styles.labelLg, variant !== 'primary' && (portal ? styles.labelInk : styles.labelDark)]}>
              {children}
            </AppText>
          ) : children}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignSelf: 'stretch' },
  pressed: { transform: [{ translateY: 1 }] },
  shadow: {
    backgroundColor: '#4f46e5',
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  shadowPortal: {
    backgroundColor: '#1854C7',
    shadowColor: '#1854C7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 4,
  },
  shadowFlat: {
    backgroundColor: colors.white,
    shadowColor: '#101828',
    shadowOpacity: 0.06,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  face: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    elevation: 0,
    backgroundColor: 'transparent',
  },
  secondary: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  secondaryPortal: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#d9dfea',
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  spinner: {
    backgroundColor: 'transparent',
    elevation: 0,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'transparent' },
  label: { color: colors.white, fontSize: 14.5 },
  labelLg: { fontSize: 16 },
  labelDark: { color: colors.text },
  labelInk: { color: colors.ink },
});
