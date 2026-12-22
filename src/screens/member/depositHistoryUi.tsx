import type { ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react-native';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { formatDate } from '../../lib/format';
import { formatMoney } from '../../lib/money';
import { errorMessage } from '../../services/errors';
import type { Bep20Deposit } from '../../services/member';
import { colors } from '../../theme/colors';

export function shortHash(value?: string | null, head = 8, tail = 6) {
  const s = String(value || '');
  if (s.length <= head + tail + 1) return s || '—';
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
}

export function DepositHistoryTable({ items }: { items: Bep20Deposit[] }) {
  return (
    <View>
      <View style={styles.head}>
        <View style={styles.headRow}>
          <AppText weight="semibold" style={[styles.headCell, styles.colDate]}>DATE</AppText>
          <AppText weight="semibold" style={[styles.headCell, styles.colAsset]}>ASSET</AppText>
          <AppText weight="semibold" style={[styles.headCell, styles.colAmount]}>AMOUNT</AppText>
        </View>
        <View style={styles.headRow}>
          <AppText weight="semibold" style={[styles.headCell, styles.colHash]}>TRANSACTION HASH</AppText>
          <AppText weight="semibold" style={[styles.headCell, styles.colStatus]}>STATUS</AppText>
        </View>
      </View>
      {items.map((item, index) => (
        <DepositHistoryRow key={item.id} item={item} last={index === items.length - 1} />
      ))}
    </View>
  );
}

function DepositHistoryRow({ item, last }: { item: Bep20Deposit; last?: boolean }) {
  const hash = item.transactionHash;
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.dataRow}>
        <AppText style={[styles.cell, styles.colDate]}>{formatDate(item.createdAt, true)}</AppText>
        <AppText numberOfLines={1} style={[styles.cell, styles.colAsset]}>{`${item.shortName || 'USDT'} · ${item.chain || 'BEP20'}`}</AppText>
        <AppText weight="bold" numberOfLines={1} style={[styles.amount, styles.colAmount]}>{formatMoney(item.amount)}</AppText>
      </View>
      <View style={styles.dataRow}>
        <View style={styles.colHash}>
          {hash ? (
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`https://bscscan.com/tx/${hash}`)}>
              <AppText weight="semibold" style={styles.hash}>{shortHash(hash)}</AppText>
            </Pressable>
          ) : <AppText style={styles.muted}>—</AppText>}
        </View>
        <View style={styles.colStatus}>
          <View style={styles.badge}>
            <View style={styles.dot} />
            <AppText weight="semibold" style={styles.badgeText}>Credited</AppText>
          </View>
        </View>
      </View>
    </View>
  );
}

export function DepositPagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (next: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / (pageSize || 1)));
  if (pages <= 1) return null;
  return (
    <View accessibilityLabel="Pagination" style={styles.pager}>
      <AppText style={styles.pagerMeta}>Page {page} of {pages} · {total} items</AppText>
      <View style={styles.pagerBtns}>
        <Button variant="secondary" disabled={page <= 1} onPress={() => onChange(page - 1)}><ChevronLeft size={16} color={colors.ink} /></Button>
        <Button variant="secondary" disabled={page >= pages} onPress={() => onChange(page + 1)}><ChevronRight size={16} color={colors.ink} /></Button>
      </View>
    </View>
  );
}

export function DepositQueryBody({ loading, error, onRetry, empty, children }: {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  empty?: boolean;
  children: ReactNode;
}) {
  if (loading) return <DepositBones />;
  if (error && empty) return <DepositErrorState error={error} onRetry={onRetry} />;
  return <>{children}</>;
}

function DepositBones() {
  return (
    <View accessibilityLabel="Loading" style={styles.bones}>
      {Array.from({ length: 3 }, (_, index) => {
        const bar = { width: `${90 - index * 8}%` as const };
        return <View key={index} style={[styles.bone, bar]} />;
      })}
    </View>
  );
}

function DepositErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <View accessibilityRole="alert" style={styles.state}>
      <View style={styles.stateIcon}><AlertCircle size={22} color={colors.danger} /></View>
      <AppText weight="bold" style={styles.stateTitle}>Could not load this section</AppText>
      <AppText style={styles.stateBody}>{errorMessage(error)}</AppText>
      {onRetry && (
        <Button variant="secondary" onPress={onRetry}>
          <RefreshCw size={14} color={colors.text} />
          <AppText weight="semibold" style={styles.btnInk}>Try again</AppText>
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: '#f7f9fc',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headCell: { color: colors.subtle, fontSize: 11, letterSpacing: 0.8 },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.white,
  },
  rowLast: { borderBottomWidth: 0 },
  dataRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  colDate: { flex: 1.55, minWidth: 0 },
  colAsset: { flex: 0.95, minWidth: 0 },
  colAmount: { width: 68, textAlign: 'right' },
  colHash: { flex: 1, minWidth: 0 },
  colStatus: { alignItems: 'flex-end' },
  cell: { color: colors.ink, fontSize: 13 },
  amount: { color: colors.ink, fontSize: 14, textAlign: 'right' },
  hash: { color: colors.royal, fontSize: 13 },
  muted: { color: colors.subtle, fontSize: 13 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: '#c6f2d6',
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  badgeText: { color: colors.success, fontSize: 12 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  pagerMeta: { flex: 1, color: colors.muted, fontSize: 13 },
  pagerBtns: { flexDirection: 'row', gap: 6 },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  btnInk: { color: colors.ink, fontSize: 14 },
});
