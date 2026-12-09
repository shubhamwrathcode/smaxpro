import type { ComponentType } from 'react';
import {
  ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Bell, Coins, Landmark, Layers, Medal,
  PiggyBank, RotateCcw, Scale, Settings2, UserPlus, Users, Wallet,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const TONES: Record<string, { bg: string; fg: string }> = {
  'tone-blue': { bg: '#eef4ff', fg: '#1854C7' },
  'tone-violet': { bg: '#eaf3ff', fg: '#1d4fb3' },
  'tone-cyan': { bg: '#eaf7ff', fg: '#0b74b5' },
  'tone-amber': { bg: '#fff7e8', fg: '#b45309' },
  'tone-green': { bg: '#ecfbf3', fg: '#15803d' },
  'tone-rose': { bg: '#fff1f3', fg: '#be123c' },
  'tone-slate': { bg: '#f2f5f9', fg: '#475569' },
};

const MAP: Record<string, [Icon, string]> = {
  roi: [Coins, 'tone-blue'],
  direct: [UserPlus, 'tone-violet'],
  level: [Layers, 'tone-cyan'],
  rank: [Medal, 'tone-amber'],
  matching: [Scale, 'tone-green'],
  deposit: [Landmark, 'tone-green'],
  investment: [PiggyBank, 'tone-blue'],
  withdrawal: [ArrowUpFromLine, 'tone-rose'],
  withdrawal_release: [RotateCcw, 'tone-slate'],
  transfer_out: [ArrowLeftRight, 'tone-rose'],
  transfer_in: [ArrowLeftRight, 'tone-green'],
  withdrawals: [ArrowDownToLine, 'tone-rose'],
  earnings: [Coins, 'tone-green'],
  team: [Users, 'tone-violet'],
  investments: [PiggyBank, 'tone-blue'],
  system: [Settings2, 'tone-slate'],
  wallet: [Wallet, 'tone-blue'],
};

export function CategoryIcon({ category, size = 17, box = 36 }: { category?: string; size?: number; box?: number }) {
  const [Icon, tone] = (category && MAP[category]) || [Bell, 'tone-slate'];
  const colors = TONES[tone];
  return (
    <View style={[styles.box, { width: box, height: box, borderRadius: Math.round(box * 0.3), backgroundColor: colors.bg }]}>
      <Icon size={size} color={colors.fg} strokeWidth={2} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
