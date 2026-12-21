import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertCircle, ArrowDownToLine, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react-native';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Amount, PrivacyProvider } from '../../components/portal';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate, titleCase } from '../../lib/format';
import type { Money } from '../../lib/money';
import { useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import { colors } from '../../theme/colors';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'processing', label: 'Processing' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
];

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'gray'> = {
  completed: 'green', credited: 'green', confirmed: 'green',
  pending: 'amber', processing: 'blue', submitted: 'blue',
  rejected: 'red', failed: 'red',
  cancelled: 'gray',
};

export function WithdrawalsScreen() {
  return (
    <PrivacyProvider>
      <WithdrawalsBody />
    </PrivacyProvider>
  );
}

function WithdrawalsBody() {
  const { go } = useMemberNav();
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const q = useQuery(['withdrawals', status, page], () => api.withdrawals.list({ status, page }));
  const wallet = useQuery(['wallet', 'summary'], () => api.wallet.summary());
  const available = wallet.data?.available;
  const reserved = wallet.data?.reserved;

  function pick(next: string) {
    setStatus(next);
    setPage(1);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <PageHeroDecor />
        <View style={styles.heroTop}>
          <View style={[styles.flex, styles.heroCopy]}>
            <View style={styles.kicker}>
              <View style={styles.kickerBar} />
              <ArrowDownToLine size={13} color={colors.royal} />
              <AppText weight="bold" style={styles.kickerText}>Funds</AppText>
            </View>
            <AppText weight="extrabold" style={styles.h1}>Withdrawals</AppText>
            <AppText style={styles.lead}>Request payouts and follow each one from submission to payment.</AppText>
          </View>
        </View>
        <Button variant="secondary" onPress={() => go('/app/withdrawals/new')}>
          <Plus size={16} color={colors.ink} />
          <AppText weight="semibold" style={styles.btnInk}>New withdrawal</AppText>
        </Button>
        <View style={styles.stats}>
          <Stat edge label="Available to withdraw" value={available ? <Amount value={available} weight="extrabold" style={styles.statValue} /> : '—'} />
          <Stat label="Reserved (in progress)" value={reserved ? <Amount value={reserved} weight="extrabold" style={styles.statValue} /> : '—'} />
          <Stat edge label="Withdrawal fee" value="Pending" hint="Not configured yet" />
        </View>
      </View>

      <View style={styles.card}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map(item => {
            const on = status === item.key;
            return (
              <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick(item.key)} style={on ? styles.chipOn : styles.chip}>
                <AppText weight="semibold" style={on ? styles.chipTextOn : styles.chipText}>{item.label}</AppText>
              </Pressable>
            );
          })}
        </ScrollView>
        {q.loading && !q.data ? <Bones /> : q.error && !q.data ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : !q.data || q.data.items.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><ArrowDownToLine size={22} color={colors.royal} /></View>
            <AppText weight="bold" style={styles.emptyTitle}>{status === 'all' ? 'No withdrawals yet' : 'No withdrawals with this status'}</AppText>
            {status === 'all' && (
              <Button onPress={() => go('/app/withdrawals/new')}>Request a withdrawal</Button>
            )}
          </View>
        ) : (
          <>
            {q.data.items.map(item => (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => go(`/app/withdrawals/${item.id}`)} style={styles.entry}>
                <Field label="ID" value={item.id} mono />
                <Field label="Requested" value={formatDate(item.createdAt)} />
                <View style={styles.field}>
                  <AppText style={styles.fieldLabel}>Destination</AppText>
                  <View style={styles.dest}>
                    <CategoryIcon category="withdrawals" box={30} size={14} />
                    <AppText weight="semibold" numberOfLines={1} style={styles.destText}>{item.destination.label}</AppText>
                  </View>
                </View>
                <Field label="Amount" money={item.amount} />
                <Field label="Fee" money={item.feeConfigured ? item.fee : undefined} fallback="Not configured" />
                <Field label="Net payout" money={item.netPayout || undefined} fallback="—" />
                <View style={styles.field}>
                  <AppText style={styles.fieldLabel}>Status</AppText>
                  <StatusBadge status={item.status} />
                </View>
              </Pressable>
            ))}
            <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onChange={setPage} />
          </>
        )}
      </View>
    </ScrollView>
  );
}

function Stat({ label, value, hint, edge }: { label: string; value: string | ReactNode; hint?: string; edge?: boolean }) {
  return (
    <View style={edge ? styles.statEdge : styles.stat}>
      <AppText weight="bold" style={styles.statLabel}>{label}</AppText>
      {typeof value === 'string' ? <AppText weight="extrabold" style={styles.statValue}>{value}</AppText> : value}
      {!!hint && <AppText style={styles.statHint}>{hint}</AppText>}
    </View>
  );
}

function Field({ label, value, money, fallback, mono }: { label: string; value?: string; money?: Money | null; fallback?: string; mono?: boolean }) {
  return (
    <View style={styles.field}>
      <AppText style={styles.fieldLabel}>{label}</AppText>
      {money ? <Amount value={money} weight="semibold" style={styles.fieldValue} /> : (
        <AppText weight="semibold" style={mono ? styles.mono : fallback ? styles.mutedValue : styles.fieldValue}>{value || fallback}</AppText>
      )}
    </View>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone = STATUS_TONE[status] || 'gray';
  const box = tone === 'green' ? styles.badgeGreen : tone === 'blue' ? styles.badgeBlue : tone === 'amber' ? styles.badgeAmber : tone === 'red' ? styles.badgeRed : styles.badgeGray;
  const text = tone === 'green' ? styles.badgeGreenText : tone === 'blue' ? styles.badgeBlueText : tone === 'amber' ? styles.badgeAmberText : tone === 'red' ? styles.badgeRedText : styles.badgeGrayText;
  return (
    <View style={[styles.badge, box]}>
      <AppText weight="semibold" style={text}>{titleCase(status)}</AppText>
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
          <AppText weight="semibold" style={styles.btnInk}>Try again</AppText>
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 32 },
  flex: { flex: 1, minWidth: 0 },
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 14, overflow: 'hidden' },
  heroCopy: { paddingRight: 108 },
  heroTop: { flexDirection: 'row' },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2, lineHeight: 36, marginTop: 8 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 6 },
  btnInk: { color: colors.ink, fontSize: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: '#eef1f6', paddingTop: 8 },
  stat: { width: '50%', paddingTop: 10, paddingLeft: 16, paddingRight: 2, paddingBottom: 8, gap: 2 },
  statEdge: { width: '50%', paddingTop: 10, paddingRight: 16, paddingBottom: 8, gap: 2, borderRightWidth: 1, borderRightColor: '#eef1f6' },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  statHint: { color: colors.subtle, fontSize: 11 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  filters: { paddingHorizontal: 12, paddingVertical: 12, gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { borderRadius: 999, borderWidth: 1, borderColor: colors.royal, backgroundColor: '#eef4ff', paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { color: colors.muted, fontSize: 13 },
  chipTextOn: { color: colors.ink, fontSize: 13 },
  entry: { paddingHorizontal: 16, paddingVertical: 12, gap: 6, borderTopWidth: 1, borderTopColor: colors.border },
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fieldLabel: { color: colors.muted, fontSize: 13 },
  fieldValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  mutedValue: { color: colors.subtle, fontSize: 13, textAlign: 'right' },
  mono: { color: colors.royal, fontSize: 13, fontVariant: ['tabular-nums'] },
  dest: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  destText: { color: colors.ink, fontSize: 14, flexShrink: 1 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeGreen: { backgroundColor: colors.successSoft },
  badgeGreenText: { color: colors.success, fontSize: 12 },
  badgeBlue: { backgroundColor: '#eef4ff' },
  badgeBlueText: { color: colors.royal, fontSize: 12 },
  badgeAmber: { backgroundColor: colors.warningSoft },
  badgeAmberText: { color: colors.warning, fontSize: 12 },
  badgeRed: { backgroundColor: colors.dangerSoft },
  badgeRedText: { color: colors.danger, fontSize: 12 },
  badgeGray: { backgroundColor: '#f1f5f9' },
  badgeGrayText: { color: '#475569', fontSize: 12 },
  empty: { alignItems: 'center', padding: 24, gap: 10 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff' },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  pagerMeta: { flex: 1, color: colors.muted, fontSize: 13 },
  pagerBtns: { flexDirection: 'row', gap: 6 },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
