import { createContext, useContext, useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { Check, Copy, Eye, EyeOff } from 'lucide-react-native';
import { formatMoney, type Money } from '../lib/money';
import { colors } from '../theme/colors';
import { AppText } from './ui/AppText';

let hideBalances = false;
const PrivacyContext = createContext({ hidden: false, toggle: () => {} });

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(hideBalances);
  const toggle = () => setHidden(current => {
    hideBalances = !current;
    return !current;
  });
  return <PrivacyContext.Provider value={{ hidden, toggle }}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy() {
  return useContext(PrivacyContext);
}

export function Amount({
  value,
  signed,
  weight = 'bold',
  style,
}: {
  value?: Money | null;
  signed?: boolean;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';
  style?: StyleProp<TextStyle>;
}) {
  const { hidden } = usePrivacy();
  if (!value) return <AppText weight={weight} style={[styles.amount, style]}>—</AppText>;
  if (hidden) {
    return <AppText weight={weight} accessibilityLabel="Hidden amount" style={[styles.amount, styles.mask, style]}>••••••</AppText>;
  }
  const n = Number(value.amount);
  const tone = signed ? (n > 0 ? styles.pos : n < 0 ? styles.neg : null) : null;
  return (
    <AppText weight={weight} style={[styles.amount, tone, style]}>
      {signed && n > 0 ? '+' : ''}
      {formatMoney(value)}
    </AppText>
  );
}

export function EyeToggle() {
  const { hidden, toggle } = usePrivacy();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hidden ? 'Show balances' : 'Hide balances'}
      accessibilityState={{ selected: hidden }}
      onPress={toggle}
      style={styles.eye}>
      {hidden ? <EyeOff size={16} color={colors.muted} /> : <Eye size={16} color={colors.muted} />}
    </Pressable>
  );
}

export function Segmented({
  options,
  value,
  onChange,
  label,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
  label: string;
}) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.seg}>
      {options.map(option => {
        const on = value === option.key;
        return (
          <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(option.key)} style={[styles.segBtn, on && styles.segOn]}>
            <AppText weight="semibold" style={[styles.segLabel, on && styles.segLabelOn]}>{option.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CopyButton({ text, label = 'Copy', copiedLabel = 'Copied' }: { text: string; label?: string; copiedLabel?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      const result = await Share.share({ message: text });
      if (result.action !== Share.sharedAction) return;
    } catch {
      return;
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  }
  return (
    <Pressable accessibilityRole="button" onPress={copy} style={styles.copy}>
      {done ? <Check size={16} color={colors.text} /> : <Copy size={16} color={colors.text} />}
      <AppText weight="semibold" style={styles.copyLabel}>{done ? copiedLabel : label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  amount: { color: colors.ink, fontVariant: ['tabular-nums'] },
  mask: { letterSpacing: 1.5, color: colors.ink },
  pos: { color: colors.success },
  neg: { color: colors.danger },
  eye: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seg: { flexDirection: 'row', backgroundColor: '#f2f5fa', borderRadius: 999, padding: 4, gap: 2 },
  segBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  segOn: { backgroundColor: colors.white, shadowColor: colors.ink, shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segLabel: { color: colors.muted, fontSize: 13 },
  segLabelOn: { color: colors.ink },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  copyLabel: { color: colors.text, fontSize: 13 },
});
