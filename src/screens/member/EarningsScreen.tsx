import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, ChevronLeft, ChevronRight, Coins, RefreshCw } from 'lucide-react-native';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Amount, PrivacyProvider } from '../../components/portal';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { cyclePurchaseLocked, cycleStatusLabel } from '../../lib/cycle';
import { formatDate, titleCase } from '../../lib/format';
import { formatMoney, type Money } from '../../lib/money';
import { useQuery } from '../../lib/useQuery';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import { INCOME_TYPES, type EarningEntry, type EarningSummary } from '../../services/member';
import { colors } from '../../theme/colors';

const RANK_PENDING = ['Rank thresholds', 'Reward calculation', 'Payment timing'];

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'gray'> = {
  active: 'green', credited: 'green', completed: 'green', confirmed: 'green', verified: 'green', qualifying: 'green',
  open: 'blue', submitted: 'blue', processing: 'blue',
  pending: 'amber', pending_payment: 'amber', pending_activation: 'amber', awaiting_payment: 'amber',
  rejected: 'red', failed: 'red',
  cancelled: 'gray', capped: 'gray', closed: 'gray',
};

export function EarningsScreen() {
  return (
    <PrivacyProvider>
      <EarningsBody />
    </PrivacyProvider>
  );
}

function EarningsBody() {
  const [sel, setSel] = useState<EarningEntry | null>(null);
  const [type, setType] = useState('roi');
  const [page, setPage] = useState(1);
  const summary = useQuery(['earnings', 'summary'], () => api.earnings.summary());
  const cycleQ = useQuery(['earnings', 'cycle'], () => api.earnings.cycle());
  const q = useQuery(['earnings', type, page], () => api.earnings.list({ type, page }));
  const cycle = cycleQ.data?.current;
  const past = (cycleQ.data?.items || []).filter(item => item?.status === 'closed' || (cycle && item?.id !== cycle?.id));
  const s = summary.data?.find(row => row.type === type);
  const rows = summary.data;

  function pick(next: string) {
    setType(next);
    setPage(1);
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <PageHeroDecor />
          <View style={styles.heroCopy}>
            <View style={styles.kicker}>
              <View style={styles.kickerBar} />
              <Coins size={13} color={colors.royal} />
              <AppText weight="bold" style={styles.kickerText}>Rewards</AppText>
            </View>
            <AppText weight="extrabold" style={styles.h1}>Reward <AppText serif style={styles.em}>history</AppText></AppText>
            <AppText style={styles.lead}>Every income entry with its gross amount, 10% deduction and net. Direct rows show who invested, the package amount, and the 5% that counted toward the 4X cap.</AppText>
          </View>
          {rows && (
            <View style={styles.stats}>
              <View style={[styles.statRow, styles.statRowLine]}>
                <Stat edge label="Total gross" value={<Amount value={sumMoney(rows, 'gross')} weight="extrabold" style={styles.statValue} />} />
                <Stat label="Total deductions" value={<Amount value={sumMoney(rows, 'deduction')} weight="extrabold" style={styles.statValue} />} />
              </View>
              <View style={styles.statRow}>
                <Stat edge label="Total net" value={<Amount value={sumMoney(rows, 'net')} weight="extrabold" style={styles.statValue} />} />
                <Stat label="Entries" value={String(rows.reduce((total, row) => total + (row?.count || 0), 0))} />
              </View>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <AppText weight="extrabold" style={styles.cycleTitle}>Earning cycle</AppText>
          </View>
          <View style={styles.cardBody}>
          {cycleQ.error && !cycleQ.data ? <Alert tone="danger">{errorMessage(cycleQ.error)}</Alert> : !cycleQ.data ? (
            <AppText style={styles.cycleCopy}>Loading cycle…</AppText>
          ) : !cycle ? (
            <AppText style={styles.cycleCopy}>No earning cycle yet. The 4X cap starts with your first package purchase.</AppText>
          ) : (
            <>
              <AppText style={styles.lead}>
                Cycle {cycle?.cycleNumber} is {cycleStatusLabel(cycle?.status).toLowerCase()}. Overall cap {formatMoney(cycle?.overallCap)} is cycle investment {formatMoney(cycle?.investmentAmount)} × {cycle?.capMultiple}. Eligible income {formatMoney(cycle?.eligibleIncome)}. Remaining payable {formatMoney(cycle?.remainingPayable)}.
              </AppText>
              <Field label="ROI credited" value={formatMoney(cycle?.roiCredited)} />
              <Field label="Direct credited" value={formatMoney(cycle?.directCredited)} />
              <Field label="Level credited" value={formatMoney(cycle?.levelCredited)} />
              <Field label="Rank and matching" value={formatMoney(cycle?.otherCredited)} />
              <Field label="Package entitlement" value={formatMoney(cycle?.packageEntitlement)} />
              <Field label="ROI weekdays left" value={`${cycle?.roiRemainingDays ?? '—'} at ${formatMoney(cycle?.roiDailyAmount)} / weekday`} />
              {cycle?.scheduleRevised && <AppText style={styles.lead}>The ROI schedule was revised after referral, level, rank, or matching income. Already credited ROI is not paid again.</AppText>}
              {cycle?.status === 'reinvest_window' && (
                <Alert tone="warning" title="Reinvestment window">Credits are paused until {formatDate(cycle?.reinvestDeadline, true)}. Buy a package in that window to start a new cycle. Login, wallet, and withdrawals still work.</Alert>
              )}
              {cyclePurchaseLocked(cycle) && (
                <Alert tone="warning" title="Purchase locked">The window ended. An admin must approve another purchase before a new cycle can start.</Alert>
              )}
              {past.length > 0 && past.map(item => (
                <Field key={item?.id || String(item?.cycleNumber)} label={`Cycle ${item?.cycleNumber} · ${cycleStatusLabel(item?.status)}`} value={`${formatMoney(item?.investmentAmount)} invested · cap ${formatMoney(item?.overallCap)} · eligible ${formatMoney(item?.eligibleIncome)}`} />
              ))}
            </>
          )}
          </View>
        </View>

        {type === 'direct' && (
          <Alert tone="info" title="Direct referral (5%)">
            When someone you refer buys a package and it is activated, you receive 5% of their invested amount. One commission per investment.
          </Alert>
        )}

        <View accessibilityRole="tablist" accessibilityLabel="Income type" style={styles.tiles}>
          {INCOME_TYPES.map(item => {
            const row = rows?.find(entry => entry.type === item.key);
            const on = type === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => pick(item.key)}
                style={on ? styles.tileOn : styles.tile}>
                <View style={styles.tileTop}>
                  <CategoryIcon category={item.key} box={34} size={16} />
                  {item.key === 'rank' && (
                    <View style={styles.pendingBadge}><AppText weight="semibold" style={styles.pendingText}>Pending</AppText></View>
                  )}
                </View>
                <AppText weight="semibold" style={styles.tileLabel}>{item.label}</AppText>
                {row ? <Amount value={row.net} weight="extrabold" style={styles.tileValue} /> : <AppText weight="extrabold" style={styles.tileValue}>—</AppText>}
                <AppText style={styles.tileHint}>{row ? `${row.count} entries` : ' '}</AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          {s && (
            <View style={styles.totals}>
              <Total label="Gross" value={s.gross} />
              <Total label="Deduction (10%)" value={s.deduction} tone="neg" />
              <Total label="Net" value={s.net} tone="pos" soft />
            </View>
          )}
          {q.loading && !q.data ? <Bones /> : q.error && !q.data ? (
            <ErrorState error={q.error} onRetry={q.refetch} />
          ) : q.data ? (
            <>
              {q.data.pendingConfiguration && (
                <View style={styles.pendingBox}>
                  <Alert tone="warning" title="Rank income is pending configuration">
                    {RANK_PENDING.map(item => <AppText key={item} style={styles.pendingItem}>• {item}</AppText>)}
                  </Alert>
                </View>
              )}
              {q.data.items.length === 0 ? (
                <Empty type={type} />
              ) : (
                <>
                  {q.data.items.map(entry => (
                    <Pressable key={entry.id} accessibilityRole="button" onPress={() => setSel(entry)} style={styles.entry}>
                      <Field label="Date" value={formatDate(entry.date)} />
                      <View style={styles.field}>
                        <AppText style={styles.fieldLabel}>Source</AppText>
                        <View style={styles.source}>
                          <CategoryIcon category={entry.type} box={30} size={14} />
                          <AppText weight="semibold" style={styles.sourceText}>{entry.source}</AppText>
                        </View>
                      </View>
                      <Field label="Gross" money={entry.gross} />
                      <Field label="Deduction" money={entry.deduction} minus />
                      <Field label="Net" money={entry.net} strong />
                      <View style={styles.field}>
                        <AppText style={styles.fieldLabel}>Status</AppText>
                        <StatusBadge status={entry.status} />
                      </View>
                    </Pressable>
                  ))}
                  <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onChange={setPage} />
                </>
              )}
            </>
          ) : null}
        </View>
      </ScrollView>
      <Detail entry={sel} onClose={() => setSel(null)} />
    </View>
  );
}

function sumMoney(rows: EarningSummary[], key: 'gross' | 'deduction' | 'net'): Money {
  return { amount: rows.reduce((total, row) => total + Number(row[key].amount), 0).toFixed(2), currency: 'USD' };
}

function Stat({ label, value, edge }: { label: string; value: string | ReactNode; edge?: boolean }) {
  return (
    <View style={edge ? styles.statEdge : styles.stat}>
      <AppText weight="bold" style={styles.statLabel}>{label}</AppText>
      {typeof value === 'string' ? <AppText weight="extrabold" style={styles.statValue}>{value}</AppText> : value}
    </View>
  );
}

function Total({ label, value, tone, soft }: { label: string; value: Money; tone?: 'neg' | 'pos'; soft?: boolean }) {
  const amountStyle = tone === 'neg' ? styles.neg : tone === 'pos' ? styles.pos : styles.totalValue;
  return (
    <View style={soft ? styles.totalSoft : styles.total}>
      <AppText style={styles.totalLabel}>{label}</AppText>
      <View style={styles.moneyRow}>
        {tone === 'neg' && <AppText weight="bold" style={styles.neg}>−</AppText>}
        <Amount value={value} weight="bold" style={amountStyle} />
      </View>
    </View>
  );
}

function Field({ label, value, money, minus, strong }: { label: string; value?: string; money?: Money; minus?: boolean; strong?: boolean }) {
  return (
    <View style={styles.field}>
      <AppText style={styles.fieldLabel}>{label}</AppText>
      {money ? (
        <View style={styles.moneyRow}>
          {minus && <AppText weight={strong ? 'bold' : 'semibold'} style={styles.negDash}>−</AppText>}
          <Amount value={money} weight={strong ? 'bold' : 'semibold'} style={minus ? styles.negAmt : styles.fieldValue} />
        </View>
      ) : (
        <AppText weight="semibold" style={styles.fieldValue}>{value}</AppText>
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

function statusLine(status: string) {
  if (status === 'credited') return 'Credited to wallet';
  if (status === 'pending') return 'Pending — not yet available';
  return status;
}

function Empty({ type }: { type: string }) {
  const body = type === 'roi'
    ? 'Daily ROI appears here once you have an active investment.'
    : type === 'direct'
      ? 'Direct referral credits appear when a person you sponsored activates a package (5% of their investment).'
      : 'Entries will appear here when this income type is credited.';
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><Coins size={22} color={colors.royal} /></View>
      <AppText weight="bold" style={styles.emptyTitle}>No entries yet</AppText>
      <AppText style={styles.emptyBody}>{body}</AppText>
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

function Detail({ entry, onClose }: { entry: EarningEntry | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const pad = { paddingBottom: Math.max(insets.bottom, 16) };
  const label = INCOME_TYPES.find(item => item.key === entry?.type)?.label || '';
  return (
    <Modal visible={!!entry} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <AppText weight="bold" style={styles.sheetTitle}>Reward details</AppText>
            <Pressable onPress={onClose}><AppText weight="bold" style={styles.close}>Close</AppText></Pressable>
          </View>
          {entry && (
            <ScrollView contentContainerStyle={[styles.sheetBody, pad]}>
              <View style={styles.detailHero}>
                <CategoryIcon category={entry.type} box={48} size={20} />
                <Amount value={entry.net} weight="extrabold" style={styles.detailAmount} />
                <StatusBadge status={entry.status} />
              </View>
              <Kv label="Reward type" value={label} />
              <Kv label="Source" value={entry.source} />
              <Kv label="Date" value={formatDate(entry.date, true)} />
              <Kv label="Gross" money={entry.gross} />
              <Kv label="Deduction" money={entry.deduction} minus />
              <Kv label="Net" money={entry.net} />
              <Kv label="Status" value={statusLine(entry.status)} />
              <Kv label="Entry ID" value={entry.id} mono />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Kv({ label, value, money, minus, mono }: { label: string; value?: string; money?: Money; minus?: boolean; mono?: boolean }) {
  return (
    <View style={styles.kv}>
      <AppText style={styles.kvLabel}>{label}</AppText>
      {money ? (
        <View style={styles.moneyRow}>
          {minus && <AppText weight="semibold" style={styles.negDash}>−</AppText>}
          <Amount value={money} weight="semibold" style={minus ? styles.negAmt : styles.kvValue} />
        </View>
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
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2, lineHeight: 36, marginTop: 4 },
  em: { fontSize: 34, color: colors.royal },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  cardHead: { paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  cardBody: { padding: 20, gap: 10 },
  cycleTitle: { color: colors.ink, fontSize: 17 },
  cycleCopy: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  stats: { marginTop: 8, borderTopWidth: 1, borderTopColor: '#eef1f6' },
  statRow: { flexDirection: 'row' },
  statRowLine: { borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  stat: { flex: 1, minWidth: 0, paddingTop: 14, paddingBottom: 12, paddingLeft: 14, gap: 4 },
  statEdge: { flex: 1, minWidth: 0, paddingTop: 14, paddingBottom: 12, paddingRight: 12, gap: 4, borderRightWidth: 1, borderRightColor: '#eef1f6' },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: { width: '48.5%', borderRadius: 16, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.white, padding: 14, gap: 4 },
  tileOn: { width: '48.5%', borderRadius: 16, borderWidth: 2, borderColor: colors.royal, backgroundColor: colors.white, padding: 14, gap: 4 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileLabel: { color: colors.muted, fontSize: 13, marginTop: 8 },
  tileValue: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  tileHint: { color: colors.subtle, fontSize: 11 },
  pendingBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.warningSoft },
  pendingText: { color: colors.warning, fontSize: 11 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  totals: { padding: 16, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  total: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: '#f7f9fc', padding: 14, gap: 4 },
  totalSoft: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: '#f5f8ff', padding: 14, gap: 4 },
  totalLabel: { color: colors.subtle, fontSize: 12 },
  totalValue: { color: colors.ink, fontSize: 20 },
  moneyRow: { flexDirection: 'row', alignItems: 'center' },
  neg: { color: colors.danger, fontSize: 20 },
  pos: { color: colors.success, fontSize: 20 },
  negDash: { color: colors.danger, fontSize: 14 },
  negAmt: { color: colors.danger, fontSize: 14 },
  entry: { paddingHorizontal: 16, paddingVertical: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fieldLabel: { color: colors.muted, fontSize: 13 },
  fieldValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  source: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  sourceText: { color: colors.ink, fontSize: 14, flexShrink: 1, textAlign: 'right' },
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
  pendingBox: { padding: 16, paddingBottom: 0 },
  pendingItem: { color: colors.warningText, fontSize: 13, lineHeight: 18, marginTop: 4 },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  pagerMeta: { flex: 1, color: colors.muted, fontSize: 13 },
  pagerBtns: { flexDirection: 'row', gap: 6 },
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
  detailAmount: { color: colors.ink, fontSize: 32, letterSpacing: -0.6 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: colors.border },
  kvLabel: { color: colors.muted, fontSize: 14 },
  kvValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  mono: { color: colors.ink, fontSize: 13, fontVariant: ['tabular-nums'], textAlign: 'right', flexShrink: 1 },
});
