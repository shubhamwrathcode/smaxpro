import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react-native';
import { colors } from '../../theme/colors';
import { AppText } from './AppText';

type Tone = 'info' | 'warning' | 'danger' | 'success';

const TONE = {
  info: { bg: colors.primarySoft, border: colors.infoBorder, fg: colors.infoText, Icon: Info },
  warning: { bg: colors.warningSoft, border: colors.warningBorder, fg: colors.warningText, Icon: AlertTriangle },
  danger: { bg: colors.dangerSoft, border: colors.dangerBorder, fg: colors.dangerText, Icon: AlertCircle },
  success: { bg: colors.successSoft, border: colors.successBorder, fg: colors.successText, Icon: CheckCircle2 },
};

type Props = {
  tone?: Tone;
  title?: string;
  children: ReactNode;
};

export function Alert({ tone = 'info', title, children }: Props) {
  const spec = TONE[tone];
  const Icon = spec.Icon;
  return (
    <View accessibilityRole={tone === 'danger' ? 'alert' : 'summary'} style={[styles.box, { backgroundColor: spec.bg, borderColor: spec.border }]}>
      <Icon size={18} color={spec.fg} />
      <View style={styles.copy}>
        {!!title && <AppText weight="bold" style={[styles.title, { color: spec.fg }]}>{title}</AppText>}
        {typeof children === 'string' ? <AppText style={[styles.body, { color: spec.fg }]}>{children}</AppText> : children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  copy: { flex: 1 },
  title: { fontSize: 14, marginBottom: 2 },
  body: { fontSize: 14, lineHeight: 20 },
});
