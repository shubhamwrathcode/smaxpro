import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { AlertCircle, ArrowLeftRight, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react-native';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate, titleCase } from '../../lib/format';
import { AMOUNT_PATTERN, formatMoney, toCents } from '../../lib/money';
import { useForm } from '../../lib/useForm';
import { compact } from '../../lib/validate';
import { invalidate, useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { ApiError, errorMessage } from '../../services/errors';
import type { TransferItem, TransferPage } from '../../services/member';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'gray'> = {
  completed: 'green', credited: 'green', confirmed: 'green',
  pending: 'amber', processing: 'blue', submitted: 'blue',
  rejected: 'red', failed: 'red',
  cancelled: 'gray',
};

export function TransferScreen() {
  const { go } = useMemberNav();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [success, setSuccess] = useState<TransferItem | null>(null);
  const wallet = useQuery(['wallet', 'summary'], () => api.wallet.summary());
  const cfg = useQuery(['wallet', 'transferConfig'], () => api.wallet.transferConfig());
  const list = useQuery(['wallet', 'transfers', page], () => api.wallet.transfers({ page }));

  const form = useForm({ recipient: '', amount: '' }, v => {
    const a = v.amount.trim();
    const available = wallet.data ? toCents(wallet.data.available.amount) : 0;
    const min = cfg.data ? toCents(cfg.data.minimum.amount) : 0;
    const max = cfg.data ? toCents(cfg.data.maximum.amount) : Infinity;
    return compact({
      recipient: !v.recipient.trim() ? 'Enter a member user ID' : null,
      amount: !a ? 'Enter an amount'
        : !AMOUNT_PATTERN.test(a) ? 'Enter a valid amount'
          : toCents(a) < min ? `Minimum transfer is ${cfg.data ? formatMoney(cfg.data.minimum) : ''}`
            : toCents(a) > max ? `Maximum transfer is ${cfg.data ? formatMoney(cfg.data.maximum) : ''}`
              : toCents(a) > available ? 'Amount exceeds your available balance' : null,
    });
  });

  if ((wallet.loading && !wallet.data) || (cfg.loading && !cfg.data)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.royal} />
        <AppText style={styles.loadingText}>Loading…</AppText>
      </View>
    );
  }
  if (!wallet.data || !cfg.data) {
    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <Alert tone="danger">{errorMessage(wallet.error || cfg.error)}</Alert>
      </ScrollView>
    );
  }

  const walletData = wallet.data;
  const config = cfg.data;

  async function onSubmit() {
    setBusy(true);
    setSubmitError(null);
    setSuccess(null);
    try {
      const row = await api.wallet.createTransfer({
        recipient: form.values.recipient.trim(),
        amount: form.values.amount.trim(),
      });
      setSuccess(row);
      form.setValues({ recipient: '', amount: '' });
      invalidate('wallet', 'dashboard', 'notifications');
      await Promise.all([wallet.refetch(), list.refetch()]);
    } catch (err) {
      setSubmitError(err);
      const apiErr = err as ApiError;
      if (apiErr.fields) form.setErrors(apiErr.fields);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <PageHeroDecor />
        <View style={styles.heroCopy}>
          <Pressable accessibilityRole="button" onPress={() => go('/app/wallet')} style={styles.back}>
            <ChevronLeft size={16} color={colors.royal} />
            <AppText weight="semibold" style={styles.backText}>Wallet</AppText>
          </Pressable>
          <View style={styles.kicker}>
            <View style={styles.kickerBar} />
            <ArrowLeftRight size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kickerText}>Wallet</AppText>
          </View>
          <AppText weight="extrabold" style={styles.h1}>Internal <AppText serif style={styles.em}>transfer</AppText></AppText>
          <AppText style={styles.lead}>Send available balance to another member. No withdrawal fee.</AppText>
        </View>
        <View style={styles.stats}>
          <Stat edge label="Available" value={formatMoney(walletData.available)} />
          <Stat label="Min" value={formatMoney(config.minimum)} />
          <Stat edge label="Max" value={formatMoney(config.maximum)} />
          <Stat label="Fee" value={formatMoney(config.fee)} />
        </View>
      </View>

      <View style={styles.card}>
        <AppText weight="bold" style={styles.cardTitle}>Send transfer</AppText>
        <View style={styles.pad}>
          {!!config.note && <Alert tone="info">{config.note}</Alert>}
          <Field
            label="Recipient user ID"
            placeholder="SAM200"
            hint="Their login / referral code"
            value={form.values.recipient}
            error={form.errors.recipient}
            autoCapitalize="none"
            onChangeText={text => form.setField('recipient', text)}
          />
          <Field
            label="Amount (USD)"
            prefix="$"
            keyboardType="decimal-pad"
            value={form.values.amount}
            error={form.errors.amount}
            onChangeText={text => form.setField('amount', text)}
          />
          {!!submitError && <Alert tone="danger">{errorMessage(submitError)}</Alert>}
          {!!success && (
            <Alert tone="success" title="Transfer sent">
              <AppText style={styles.successText}>
                {formatMoney(success.amount)} sent · ref <AppText style={styles.mono}>{success.reference}</AppText>
              </AppText>
            </Alert>
          )}
          <Button onPress={form.handleSubmit(onSubmit)} loading={busy} disabled={toCents(walletData.available.amount) <= 0}>
            Send transfer
          </Button>
        </View>
      </View>

      <View style={styles.card}>
        <AppText weight="bold" style={styles.cardTitle}>Recent transfers</AppText>
        <QueryBody
          loading={list.loading && !list.data}
          error={list.error && !list.data ? list.error : null}
          onRetry={list.refetch}
          empty={!list.data}
        >
          {list.data && list.data.items.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><ArrowLeftRight size={22} color={colors.royal} /></View>
              <AppText weight="bold" style={styles.emptyTitle}>No transfers yet</AppText>
              <AppText style={styles.emptyBody}>Sent and received transfers appear here.</AppText>
            </View>
          ) : list.data ? (
            <TransferList data={list.data} onPage={setPage} />
          ) : null}
        </QueryBody>
      </View>
    </ScrollView>
  );
}

function TransferList({ data, onPage }: { data: TransferPage; onPage: (page: number) => void }) {
  return (
    <>
      {data.items.map(item => <TransferRow key={item.id} item={item} />)}
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={onPage} />
    </>
  );
}

function TransferRow({ item }: { item: TransferItem }) {
  const sent = item.direction === 'sent';
  return (
    <View style={styles.entry}>
      <Row label="Date" value={formatDate(item.createdAt)} />
      <Row label="Direction" value={sent ? 'Sent' : 'Received'} />
      <Row label="Reference" value={item.reference} mono />
      <View style={styles.field}>
        <AppText style={styles.fieldLabel}>Amount</AppText>
        <AppText weight="semibold" style={sent ? styles.neg : styles.pos}>{sent ? '−' : '+'}{formatMoney(item.amount)}</AppText>
      </View>
      <View style={styles.field}>
        <AppText style={styles.fieldLabel}>Status</AppText>
        <StatusBadge status={item.status} />
      </View>
    </View>
  );
}

function Field({ label, value, error, hint, prefix, placeholder, keyboardType, autoCapitalize, onChangeText }: {
  label: string;
  value: string;
  error?: string;
  hint?: string;
  prefix?: string;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad';
  autoCapitalize?: 'none' | 'sentences';
  onChangeText: (text: string) => void;
}) {
  return (
    <View style={styles.fieldBlock}>
      <AppText weight="semibold" style={styles.label}>{label}<AppText style={styles.req}> *</AppText></AppText>
      <View style={[styles.inputRow, !!error && styles.inputBad]}>
        {!!prefix && <AppText style={styles.prefix}>{prefix}</AppText>}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.subtle}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize || 'none'}
          autoCorrect={false}
          style={styles.input}
        />
      </View>
      {!!error && <AppText style={styles.fieldError}>{error}</AppText>}
      {!error && !!hint && <AppText style={styles.hint}>{hint}</AppText>}
    </View>
  );
}

function Stat({ label, value, edge }: { label: string; value: string; edge?: boolean }) {
  return (
    <View style={edge ? styles.statEdge : styles.stat}>
      <AppText weight="semibold" style={styles.statLabel}>{label}</AppText>
      <AppText weight="extrabold" style={styles.statValue}>{value}</AppText>
    </View>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.field}>
      <AppText style={styles.fieldLabel}>{label}</AppText>
      <AppText weight="semibold" style={mono ? styles.ref : styles.fieldValue}>{value}</AppText>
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

function QueryBody({ loading, error, onRetry, empty, children }: {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  empty?: boolean;
  children: ReactNode;
}) {
  if (loading) return <Bones />;
  if (error && empty) return <ErrorState error={error} onRetry={onRetry} />;
  return <>{children}</>;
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
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  loadingText: { color: colors.muted, fontSize: 14 },
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 8, overflow: 'hidden' },
  heroCopy: { paddingRight: 108, gap: 8 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  backText: { color: colors.royal, fontSize: 13 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2, lineHeight: 38 },
  em: { fontSize: 34, color: colors.royal },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, borderTopWidth: 1, borderTopColor: '#eef1f6', paddingTop: 8 },
  stat: { width: '50%', paddingTop: 10, paddingLeft: 16, paddingRight: 2, paddingBottom: 8, gap: 2 },
  statEdge: { width: '50%', paddingTop: 10, paddingRight: 16, paddingBottom: 8, gap: 2, borderRightWidth: 1, borderRightColor: '#eef1f6' },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardTitle: { color: colors.ink, fontSize: 16, paddingHorizontal: 16, paddingTop: 16 },
  pad: { padding: 16, gap: 12 },
  fieldBlock: { gap: 6 },
  label: { color: colors.ink, fontSize: 14 },
  req: { color: colors.danger },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, backgroundColor: colors.white, paddingHorizontal: 12 },
  inputBad: { borderColor: colors.danger },
  prefix: { color: colors.muted, fontSize: 16, marginRight: 4 },
  input: { flex: 1, height: 48, color: colors.ink, fontSize: 16, fontFamily: fonts.medium },
  fieldError: { color: colors.danger, fontSize: 13 },
  hint: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
  successText: { color: colors.successText, fontSize: 14, lineHeight: 20 },
  mono: { color: colors.successText, fontSize: 14, fontVariant: ['tabular-nums'] },
  entry: { paddingHorizontal: 16, paddingVertical: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.border },
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fieldLabel: { color: colors.muted, fontSize: 13 },
  fieldValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  ref: { color: colors.royal, fontSize: 13, fontVariant: ['tabular-nums'], textAlign: 'right', flexShrink: 1 },
  neg: { color: colors.danger, fontSize: 14 },
  pos: { color: colors.success, fontSize: 14 },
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
  empty: { alignItems: 'center', padding: 24, gap: 8 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff' },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  pagerMeta: { flex: 1, color: colors.muted, fontSize: 13 },
  pagerBtns: { flexDirection: 'row', gap: 6 },
  btnInk: { color: colors.ink, fontSize: 14 },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
