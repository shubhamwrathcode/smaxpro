import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { colors } from '../../theme/colors';
import { AppText } from './AppText';

type Props = {
  label: ReactNode;
  checked: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
};

export function Checkbox({ label, checked, error, onChange }: Props) {
  return (
    <View style={styles.field}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          onPress={() => onChange(!checked)}
          hitSlop={8}
          style={[styles.box, checked && styles.boxOn]}>
          {checked ? <Check size={12} color={colors.white} strokeWidth={3} /> : null}
        </Pressable>
        <View style={styles.label}>{label}</View>
      </View>
      {!!error && <AppText style={styles.error}>{error}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  box: {
    width: 17,
    height: 17,
    marginTop: 3,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { flex: 1 },
  error: { color: colors.danger, fontSize: 12.5 },
});
