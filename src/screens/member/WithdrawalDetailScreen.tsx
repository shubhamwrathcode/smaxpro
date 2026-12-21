import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert as Confirm, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertCircle, ArrowDownToLine, ChevronLeft, RefreshCw } from 'lucide-react-native';
import { Amount, PrivacyProvider } from '../../components/portal';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate, titleCase } from '../../lib/format';
import { formatMoney } from '../../lib/money';
import { invalidate, useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { WithdrawalItem } from '../../services/member';
import { colors } from '../../theme/colors';

const STEPS = [
  { key: 'r', label: 'Requested' },
  { key: 'p', label: 'Processing' },
  { key: 'd', label: 'Paid out' },
];

const STEP_INDEX: Record<string, number> = { pending: 0, processing: 1, completed: 3, rejected: 0, cancelled: 0 };

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'gray'> = {
  completed: 'green', pending: 'amber', processing: 'blue', rejected: 'red', cancelled: 'gray',
};

export function WithdrawalDetailScreen({ id }: { id: string }) {
  return (
    <PrivacyProvider>
      <DetailBody id={id} />
    </PrivacyProvider>
  );
}

function DetailBody({ id }: { id: string }) {
  const { go } = useMemberNav();
  const q = useQuery(['withdrawals', 'detail', id], () => api.withdrawals.get(id));
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const missing = (q.error as { status?: number } | null)?.status === 404;

  if (q.loading && !q.data) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.royal} />
        <AppText style={styles.loadingText}>Loading…</AppText>
      </View>
    );
  }

  if (!q.data) {
    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <Pressable onPress={() => go('/app/withdrawals')} style={styles.back}>
          <ChevronLeft size={16} color={colors.royal} />
          <AppText weight="semibold" style={styles.backText}>Withdrawals</AppText>
        </Pressable>
        <View style={styles.card}>
          <ErrorState title={missing ? 'Withdrawal not found' : 'Could not load this section'} error={q.error} onRetry={missing ? undefined : q.refetch} />
        </View>
      </ScrollView>
    );
  }

  const w = q.data;
  function cancel() {
    Confirm.alert(
      'Cancel this withdrawal?',
      'The reserved amount will return to your available balance.',
      [
        { text: 'Keep request', style: 'cancel' },
        { text: 'Cancel request', style: 'destructive', onPress: () => { runCancel(w.id); } },
      ],
    );
  }

  async function runCancel(withdrawalId: string) {
    setCancelling(true);
    setError(null);
    try {
      await api.withdrawals.cancel(withdrawalId);
      invalidate('withdrawals', 'wallet', 'dashboard');
    } catch (err) {
      setError(err);
    } finally {
      setCancelling(false);
    }
  }

  const failed = w.status === 'rejected' ? 'Rejected' : w.status === 'cancelled' ? 'Cancelled' : '';
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <PageHeroDecor />
        <View style={styles.heroCopy}>
          <Pressable onPress={() => go('/app/withdrawals')} style={styles.back}>
            <ChevronLeft size={16} color={colors.royal} />
            <AppText weight="semibold" style={styles.backText}>Withdrawals</AppText>
          </Pressable>
          <View style={styles.kicker}>
            <View style={styles.kickerBar} />
            <ArrowDownToLine size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kickerText}>{w.id}</AppText>
          </View>
          <AppText weight="extrabold" style={styles.h1}>{formatMoney(w.amount)}</AppText>
          <AppText style={styles.lead}>{w.destination.label} · requested {formatDate(w.createdAt)}</AppText>
        </View>
        <View style={styles.actions}>
          <StatusBadge status={w.status} />
          {w.status === 'pending' && (
            <Button variant="secondary" disabled={cancelling} onPress={cancel}>
              <AppText weight="semibold" style={styles.btnInk}>{cancelling ? 'Cancelling…' : 'Cancel request'}</AppText>
            </Button>
          )}
        </View>
        <View style={styles.stats}>
          <Stat edge label="Fee" value={w.feeConfigured && w.fee ? formatMoney(w.fee) : 'Pending'} />
          <Stat label="Net payout" value={w.netPayout ? formatMoney(w.netPayout) : '—'} />
          <Stat edge label="Last updated" value={formatDate(w.updatedAt)} />
        </View>
      </View>

      <View style={styles.cardPad}>
        <Stepper current={STEP_INDEX[w.status] ?? 0} failed={failed} />
      </View>
      {error ? <Alert tone="danger">{errorMessage(error)}</Alert> : null}
      {w.status === 'pending' && (
        <Alert tone="info">This amount is held in your reserved balance until an admin sends the BEP20 payout. The transaction hash appears only when status is completed.</Alert>
      )}

      <View style={styles.card}>
        <AppText weight="bold" style={styles.cardTitle}>Details</AppText>
        <View style={styles.pad}>
          <Row label="Status"><StatusBadge status={w.status} /></Row>
          <Row label="Amount"><Amount value={w.amount} weight="semibold" style={styles.rowValue} /></Row>
          <Row label={`Fee${w.feePercent ? ` (${w.feePercent}%)` : ''}`}>{w.fee ? <Amount value={w.fee} weight="semibold" style={styles.rowValue} /> : <AppText weight="semibold" style={styles.muted}>—</AppText>}</Row>
          <Row label="Net payout">{w.netPayout ? <Amount value={w.netPayout} weight="semibold" style={styles.rowValue} /> : <AppText weight="semibold" style={styles.muted}>—</AppText>}</Row>
          <Row label="Funds" value={w.fundsState || '—'} />
          <Row label="Destination">
            <View style={styles.dest}>
              <AppText weight="semibold" style={styles.rowValue}>{w.destination.label}</AppText>
              {!!w.destination.address && <AppText style={styles.address}>{w.destination.address}</AppText>}
            </View>
          </Row>
          <Row label="Payout tx">{w.providerReference ? <AppText style={styles.address}>{w.providerReference}</AppText> : <AppText style={styles.muted}>Not sent yet</AppText>}</Row>
          <Row label="Requested" value={formatDate(w.createdAt, true)} />
          <Row label="Last updated" value={formatDate(w.updatedAt, true)} />
        </View>
      </View>

      <View style={styles.card}>
        <AppText weight="bold" style={styles.cardTitle}>Timeline</AppText>
        <Timeline items={w.timeline || []} />
      </View>
    </ScrollView>
  );
}

function Stepper({ current, failed }: { current: number; failed: string }) {
  const steps = failed ? [...STEPS, { key: 'f', label: failed }] : STEPS;
  return (
    <View accessibilityLabel="Progress" style={styles.steps}>
      {steps.map((step, index) => {
        const done = !failed && index < current;
        const on = !failed && index === Math.min(current, STEPS.length - 1) && current < STEPS.length;
        const bad = !!failed && index === steps.length - 1;
        return (
          <View key={step.key} style={styles.step}>
            {index > 0 && <View style={[styles.stepLine, done && styles.stepLineOn, bad && styles.stepLineBad]} />}
            <View style={[styles.dot, done && styles.dotOn, on && styles.dotCurrent, bad && styles.dotBad]}>
              <AppText weight="bold" style={done || bad ? styles.dotTextOn : styles.dotText}>{bad ? '!' : done ? '✓' : index + 1}</AppText>
            </View>
            <AppText weight="semibold" style={styles.stepLabel}>{step.label}</AppText>
          </View>
        );
      })}
    </View>
  );
}

function Stat({ label, value, edge }: { label: string; value: string; edge?: boolean }) {
  return (
    <View style={edge ? styles.statEdge : styles.stat}>
      <AppText weight="bold" style={styles.statLabel}>{label}</AppText>
      <AppText weight="extrabold" style={styles.statValue}>{value}</AppText>
    </View>
  );
}

function Row({ label, value, children }: { label: string; value?: string; children?: ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText style={styles.rowLabel}>{label}</AppText>
      {children || <AppText weight="semibold" style={styles.rowValue}>{value}</AppText>}
    </View>
  );
}

function Timeline({ items }: { items: NonNullable<WithdrawalItem['timeline']> }) {
  const rows = [...items].reverse();
  if (!rows.length) return <AppText style={styles.emptyTimeline}>No updates yet.</AppText>;
  return (
    <View style={styles.timeline}>
      {rows.map(item => (
        <View key={item.at + item.label} style={styles.event}>
          <View style={styles.eventDot} />
          <View style={styles.flex}>
            <AppText weight="bold" style={styles.eventTitle}>{item.label}</AppText>
            <AppText style={styles.eventTime}>{formatDate(item.at, true)}</AppText>
            {!!item.detail && <AppText style={styles.eventDetail}>{item.detail}</AppText>}
          </View>
        </View>
      ))}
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

function ErrorState({ title, error, onRetry }: { title: string; error: unknown; onRetry?: () => void }) {
  return (
    <View accessibilityRole="alert" style={styles.state}>
      <View style={styles.stateIcon}><AlertCircle size={22} color={colors.danger} /></View>
      <AppText weight="bold" style={styles.stateTitle}>{title}</AppText>
      <AppText style={styles.stateBody}>{errorMessage(error)}</AppText>
      {onRetry && (
        <Button variant="secondary" onPress={onRetry}>
          <RefreshCw size={14} color={colors.ink} />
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
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  loadingText: { color: colors.muted, fontSize: 14 },
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 8, overflow: 'hidden' },
  heroCopy: { paddingRight: 108, gap: 8 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  backText: { color: colors.royal, fontSize: 13 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 0.4 },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2, lineHeight: 36 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  btnInk: { color: colors.ink, fontSize: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, borderTopWidth: 1, borderTopColor: '#eef1f6', paddingTop: 8 },
  stat: { width: '50%', paddingTop: 10, paddingRight: 8, paddingBottom: 6, gap: 2 },
  statEdge: { width: '50%', paddingTop: 10, paddingRight: 8, paddingBottom: 6, gap: 2, borderRightWidth: 1, borderRightColor: '#eef1f6' },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 16, letterSpacing: -0.3 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardPad: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 16 },
  cardTitle: { color: colors.ink, fontSize: 16, paddingHorizontal: 16, paddingTop: 16 },
  pad: { paddingHorizontal: 16, paddingBottom: 8 },
  steps: { gap: 0 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  stepLine: { position: 'absolute', left: 13, top: -16, width: 2, height: 16, backgroundColor: '#e6ecf5' },
  stepLineOn: { backgroundColor: colors.royal },
  stepLineBad: { backgroundColor: colors.danger },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, borderWidth: 2, borderColor: '#dfe6f2' },
  dotOn: { backgroundColor: colors.royal, borderColor: colors.royal },
  dotCurrent: { borderColor: colors.royal },
  dotBad: { backgroundColor: colors.danger, borderColor: colors.danger },
  dotText: { color: colors.subtle, fontSize: 12 },
  dotTextOn: { color: colors.white, fontSize: 12 },
  stepLabel: { color: colors.ink, fontSize: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: colors.border },
  rowLabel: { color: colors.muted, fontSize: 14, flexShrink: 0 },
  rowValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  muted: { color: colors.subtle, fontSize: 14, textAlign: 'right' },
  dest: { flex: 1, alignItems: 'flex-end', gap: 2 },
  address: { color: colors.subtle, fontSize: 12, textAlign: 'right' },
  timeline: { padding: 16, gap: 14 },
  event: { flexDirection: 'row', gap: 10 },
  eventDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.royal, marginTop: 6 },
  eventTitle: { color: colors.ink, fontSize: 14 },
  eventTime: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  eventDetail: { color: colors.muted, fontSize: 13, marginTop: 2 },
  emptyTimeline: { color: colors.muted, fontSize: 14, padding: 16 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-end' },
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
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
