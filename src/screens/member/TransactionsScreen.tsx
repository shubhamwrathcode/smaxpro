import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, ChevronLeft, ChevronRight, ReceiptText, RefreshCw } from 'lucide-react-native';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Amount, PrivacyProvider } from '../../components/portal';
import { AppText } from '../../components/ui/AppText';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate, titleCase } from '../../lib/format';
import type { Money } from '../../lib/money';
import { useQuery } from '../../lib/useQuery';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { LedgerEntry } from '../../services/member';
import { colors } from '../../theme/colors';

const label = (category?: string) => (
  category === 'roi' ? 'Daily ROI' : category === 'withdrawal_release' ? 'Withdrawal release' : titleCase(category)
);

export function TransactionsScreen() {
  return (
    <PrivacyProvider>
      <TransactionsBody />
    </PrivacyProvider>
  );
}

function TransactionsBody() {
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<LedgerEntry | null>(null);
  const q = useQuery(['wallet', 'ledger', page], () => api.wallet.ledger({ page }));

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <PageHeroDecor />
          <View style={styles.heroCopy}>
            <View style={styles.kicker}>
              <View style={styles.kickerBar} />
              <ReceiptText size={13} color={colors.royal} />
              <AppText weight="bold" style={styles.kickerText}>Transactions</AppText>
            </View>
            <View style={styles.titleRow}>
              <AppText weight="extrabold" style={styles.h1}>Transaction </AppText>
              <GradientSerif text="history" size={34} />
            </View>
            <AppText style={styles.lead}>Every credit and debit on your wallet, newest first, with the running balance after each entry.</AppText>
          </View>
        </View>

        <View accessibilityLabel="Transactions" style={styles.card}>
          {q.loading && !q.data ? <Bones /> : q.error && !q.data ? (
            <ErrorState error={q.error} onRetry={q.refetch} />
          ) : !q.data || q.data.items.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><ReceiptText size={22} color={colors.royal} /></View>
              <AppText weight="bold" style={styles.emptyTitle}>No transactions yet</AppText>
              <AppText style={styles.emptyBody}>Your deposits, rewards and withdrawals will be listed here.</AppText>
            </View>
          ) : (
            <>
              {q.data.items.map(entry => (
                <Pressable key={entry.id} accessibilityRole="button" onPress={() => setSel(entry)} style={styles.row}>
                  <CategoryIcon category={entry.category} box={40} size={16} />
                  <View style={styles.main}>
                    <AppText weight="semibold" numberOfLines={1} style={styles.rowTitle}>{label(entry.category)}</AppText>
                    <AppText style={styles.rowDate}>{formatDate(entry.date, true)}</AppText>
                  </View>
                  <Amount value={entry.amount} signed weight="bold" style={styles.rowAmt} />
                </Pressable>
              ))}
              <Pagination page={q.data.page || page} pageSize={q.data.pageSize || q.data.items.length} total={q.data.total || q.data.items.length} onChange={setPage} />
            </>
          )}
        </View>
      </ScrollView>
      <Detail entry={sel} onClose={() => setSel(null)} />
    </View>
  );
}

function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (next: number) => void }) {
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

function Detail({ entry, onClose }: { entry: LedgerEntry | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const pad = { paddingBottom: Math.max(insets.bottom, 16) };
  const credit = Number(entry?.amount.amount) >= 0;
  return (
    <Modal visible={!!entry} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <AppText weight="bold" style={styles.sheetTitle}>Transaction details</AppText>
            <Pressable onPress={onClose}><AppText weight="bold" style={styles.close}>Close</AppText></Pressable>
          </View>
          {entry && (
            <ScrollView contentContainerStyle={[styles.sheetBody, pad]}>
              <View style={styles.detailHero}>
                <CategoryIcon category={entry.category} box={48} size={20} />
                <Amount value={entry.amount} signed weight="extrabold" style={styles.detailAmount} />
                <View style={credit ? styles.badgeGreen : styles.badgeGray}>
                  <AppText weight="semibold" style={credit ? styles.badgeGreenText : styles.badgeGrayText}>{credit ? 'Credit' : 'Debit'}</AppText>
                </View>
              </View>
              <Kv label="Type" value={label(entry.category)} />
              <Kv label="Description" value={entry.description} />
              <Kv label="Date & time" value={formatDate(entry.date, true)} />
              <Kv label="Asset" value={entry.amount.currency || '—'} />
              <Kv label="Balance after" money={entry.balanceAfter ?? null} />
              <Kv label="Reference" value={entry.reference || '—'} mono />
              <Kv label="Entry ID" value={entry.id} mono />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Kv({ label: name, value, money, mono }: { label: string; value?: string; money?: Money | null; mono?: boolean }) {
  return (
    <View style={styles.kv}>
      <AppText style={styles.kvLabel}>{name}</AppText>
      {money !== undefined ? (
        <Amount value={money} weight="semibold" style={styles.kvValue} />
      ) : (
        <AppText weight="semibold" style={mono ? styles.mono : styles.kvValue}>{value}</AppText>
      )}
    </View>
  );
}

function Bones() {
  return (
    <View accessibilityLabel="Loading" style={styles.bones}>
      {Array.from({ length: 4 }, (_, index) => {
        const bar = { width: `${90 - index * 8}%` as const };
        return <View key={index} style={[styles.bone, bar]} />;
      })}
    </View>
  );
}

function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <View accessibilityRole="alert" style={styles.state}>
      <View style={styles.stateIcon}><AlertCircle size={22} color={colors.danger} /></View>
      <AppText weight="bold" style={styles.stateTitle}>Could not load this section</AppText>
      <AppText style={styles.stateBody}>{errorMessage(error)}</AppText>
      {onRetry && (
        <Button variant="secondary" onPress={onRetry}>
          <RefreshCw size={14} color={colors.text} />
          <AppText weight="semibold" style={styles.retry}>Try again</AppText>
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 32 },
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 8, overflow: 'hidden' },
  heroCopy: { paddingRight: 108, gap: 8 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 4 },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14 },
  main: { flex: 1, minWidth: 0 },
  rowTitle: { color: colors.ink, fontSize: 14 },
  rowDate: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  rowAmt: { fontSize: 15 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  pagerMeta: { flex: 1, color: colors.muted, fontSize: 13 },
  pagerBtns: { flexDirection: 'row', gap: 6 },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retry: { color: colors.text, fontSize: 14 },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(11, 20, 48, 0.36)' },
  sheet: { maxHeight: '88%', backgroundColor: colors.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12 },
  sheetTitle: { color: colors.ink, fontSize: 18 },
  close: { color: colors.royal, fontSize: 14 },
  sheetBody: { paddingHorizontal: 18 },
  detailHero: { alignItems: 'center', gap: 10, paddingBottom: 20, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  detailAmount: { fontSize: 32, letterSpacing: -0.6 },
  badgeGreen: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: colors.successSoft },
  badgeGreenText: { color: colors.success, fontSize: 12 },
  badgeGray: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: '#f1f5f9' },
  badgeGrayText: { color: '#475569', fontSize: 12 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: colors.border },
  kvLabel: { color: colors.muted, fontSize: 14 },
  kvValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  mono: { color: colors.ink, fontSize: 13, fontVariant: ['tabular-nums'], textAlign: 'right', flexShrink: 1 },
});
