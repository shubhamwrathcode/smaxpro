import { Fragment, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowDownToLine, ChevronLeft, Clock, ShieldCheck } from 'lucide-react-native';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { AMOUNT_PATTERN, formatMoney, toCents } from '../../lib/money';
import { useForm } from '../../lib/useForm';
import { compact } from '../../lib/validate';
import { invalidate, useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { ApiError, errorMessage } from '../../services/errors';
import type { WithdrawalItem, WithdrawalPreview } from '../../services/member';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';

const BEP20_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const DEST_TYPE = 'usdt_bep20';
const STEPS = ['Details', 'Review', 'Submitted'];

export function NewWithdrawalScreen() {
  const { go } = useMemberNav();
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<WithdrawalItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ApiError | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [preview, setPreview] = useState<WithdrawalPreview | null>(null);
  const [previewError, setPreviewError] = useState<unknown>(null);
  const [previewing, setPreviewing] = useState(false);
  const wallet = useQuery(['wallet', 'summary'], () => api.wallet.summary());
  const cfg = useQuery(['withdrawals', 'config'], () => api.withdrawals.config());
  const depositAddr = useQuery(['wallet', 'deposit-address'], () => api.wallet.depositAddress());

  const form = useForm({ amount: '', address: '' }, v => {
    const a = v.amount.trim();
    const address = v.address.trim();
    const available = wallet.data ? toCents(wallet.data.available.amount) : 0;
    const min = cfg.data?.minimum ? toCents(cfg.data.minimum.amount) : 0;
    const max = cfg.data?.maximum ? toCents(cfg.data.maximum.amount) : null;
    const own = depositAddr.data?.address;
    let addressError: string | null = null;
    if (!address) addressError = 'Enter a BEP20 address';
    else if (!BEP20_ADDRESS_RE.test(address)) addressError = 'Enter a valid BEP20 address';
    else if (own && own.toLowerCase() === address.toLowerCase()) addressError = 'This is your deposit address';
    return compact({
      amount: !a ? 'Enter an amount'
        : !AMOUNT_PATTERN.test(a) ? 'Enter a valid amount'
          : toCents(a) < min ? `Minimum withdrawal is ${formatMoney(cfg.data?.minimum)}`
            : max != null && toCents(a) > max ? `Maximum withdrawal is ${formatMoney(cfg.data?.maximum)}`
              : toCents(a) > available ? 'Amount exceeds your available balance' : null,
      address: addressError,
    });
  });

  useEffect(() => {
    if (step !== 0) return undefined;
    setPreview(null);
    setPreviewError(null);
    const a = form.values.amount.trim();
    if (!a || !AMOUNT_PATTERN.test(a)) return undefined;
    let active = true;
    setPreviewing(true);
    const t = setTimeout(async () => {
      try {
        const res = await api.withdrawals.preview({ amount: a });
        if (active) setPreview(res);
      } catch (err) {
        if (active) setPreviewError(err);
      } finally {
        if (active) setPreviewing(false);
      }
    }, 300);
    return () => { active = false; clearTimeout(t); };
  }, [form.values.amount, step]);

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
  const destType = config.destinationTypes.find(item => item.type === DEST_TYPE) || config.destinationTypes[0];
  const feePct = preview?.feePercent || config.feePercent || result?.feePercent;
  const breakdown = localBreakdown(form.values.amount.trim(), feePct);
  const feeLabel = preview?.fee || result?.fee || breakdown?.fee;
  const netLabel = preview?.netPayout || result?.netPayout || breakdown?.netPayout;
  const review = form.handleSubmit(async () => { setStep(1); });
  const noBalance = toCents(walletData.available.amount) <= 0;

  async function submit() {
    setConfirming(false);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await api.withdrawals.create({
        amount: form.values.amount.trim(),
        destination: { type: DEST_TYPE, address: form.values.address.trim() },
      });
      setResult(created);
      invalidate('wallet', 'withdrawals', 'dashboard', 'notifications');
      await wallet.refetch();
      setStep(2);
    } catch (err) {
      const apiErr = err as ApiError;
      setSubmitError(apiErr);
      if (apiErr.fields) {
        form.setErrors(apiErr.fields);
        setStep(0);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <PageHeroDecor />
          <View style={styles.heroCopy}>
            <Pressable accessibilityRole="button" onPress={() => go('/app/withdrawals')} style={styles.back}>
              <ChevronLeft size={16} color={colors.royal} />
              <AppText weight="semibold" style={styles.backText}>Withdrawals</AppText>
            </Pressable>
            <View style={styles.kicker}>
              <View style={styles.kickerBar} />
              <ArrowDownToLine size={13} color={colors.royal} />
              <AppText weight="bold" style={styles.kickerText}>New withdrawal</AppText>
            </View>
            <AppText weight="extrabold" style={styles.h1}>Cash out your earnings</AppText>
            <AppText style={styles.lead}>Withdrawals go to a BEP20 wallet you control. A fee applies only on withdrawal. The full amount stays reserved until admin pays it out.</AppText>
          </View>
          <View style={styles.stats}>
            <View style={styles.statRow}>
              <Stat edge label="Available" value={formatMoney(walletData.available)} />
              <Stat label="Fee" value={config.feeConfigured ? feePercentText(config.feePercent) : 'Pending'} />
            </View>
            <View style={styles.statWide}>
              <AppText weight="bold" style={styles.statLabel}>Min / Max</AppText>
              <AppText weight="extrabold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.statRange}>
                {formatMoney(config.minimum)}{config.maximum ? ` – ${formatMoney(config.maximum)}` : ''}
              </AppText>
            </View>
          </View>
          <StepBar current={step} />
        </View>

        {step === 0 && (
          <View style={styles.card}>
            <AppText weight="bold" style={styles.cardTitle}>Withdrawal details</AppText>
            <View style={styles.pad}>
              <Field
                label="Amount (USD)"
                prefix="$"
                value={form.values.amount}
                error={form.errors.amount}
                keyboardType="decimal-pad"
                onChangeText={text => form.setField('amount', text)}
                hint={`Available: ${formatMoney(walletData.available)} · Fee ${config.feePercent || '—'}%`}
              />
              <View accessibilityLabel="Quick amounts" style={styles.chips}>
                {[25, 50, 75, 100].map(pct => (
                  <Pressable
                    key={pct}
                    accessibilityRole="button"
                    onPress={() => form.setField('amount', (Math.floor(toCents(walletData.available.amount) * pct / 100) / 100).toFixed(2))}
                    style={styles.chip}>
                    <AppText weight="semibold" style={styles.chipText}>{pct === 100 ? 'Max' : `${pct}%`}</AppText>
                  </Pressable>
                ))}
              </View>
              {previewing && <AppText style={styles.calculating}>Calculating fee…</AppText>}
              {preview && (
                <View accessibilityRole="summary" style={styles.preview}>
                  <Mini label="Requested" value={formatMoney(preview.amount)} />
                  <Mini label={`Fee (${preview.feePercent}%)`} value={formatMoney(preview.fee)} tone="neg" />
                  <Mini label="You receive" value={formatMoney(preview.netPayout)} tone="pos" />
                  {!preview.sufficient && <AppText style={styles.exceeds}>Exceeds available balance of {formatMoney(preview.available)}.</AppText>}
                </View>
              )}
              {!!previewError && !form.errors.amount && <Alert tone="danger">{errorMessage(previewError)}</Alert>}
              <Field
                label="BEP20 wallet address"
                value={form.values.address}
                error={form.errors.address}
                placeholder={destType?.placeholder || '0x…'}
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={text => form.setField('address', text)}
                hint="USDT (BEP20) only. Do not use your deposit address from Add funds."
              />
              {!!submitError && !submitError.fields && <Alert tone="danger">{errorMessage(submitError)}</Alert>}
              {!!submitError?.fields?.address && <Alert tone="danger">{submitError.fields.address}</Alert>}
              <Button disabled={noBalance || (!!preview && !preview.sufficient)} onPress={review}>Review withdrawal</Button>
              {noBalance && <Alert tone="info">You have no available balance to withdraw yet.</Alert>}
            </View>
          </View>
        )}

        {step === 1 && (
          <View style={styles.card}>
            <AppText weight="bold" style={styles.cardTitle}>Review withdrawal</AppText>
            <View style={styles.pad}>
              <Receipt label="Destination" value={destType?.label || 'USDT (BEP20)'} detail={form.values.address} />
              <Receipt label={`Fee (${feePct || '—'}%)`} value={feeLabel ? formatMoney(feeLabel) : '—'} />
              <Receipt label="Net payout" value={netLabel ? formatMoney(netLabel) : '—'} />
              <Receipt label="Amount reserved" value={formatMoney({ amount: form.values.amount.trim(), currency: 'USD' })} total />
              <Alert tone="info">On submit, the full amount moves to reserved. Status stays pending until an admin sends the payout. {config.note}</Alert>
              {!!submitError && <Alert tone="danger">{errorMessage(submitError)}</Alert>}
              <View style={styles.actions}>
                <Button variant="secondary" disabled={submitting} onPress={() => setStep(0)} style={styles.action}>Back</Button>
                <Button loading={submitting} onPress={() => setConfirming(true)} style={styles.action}>Submit withdrawal</Button>
              </View>
            </View>
          </View>
        )}

        {step === 2 && result && (
          <View style={styles.card}>
            <View style={styles.success}>
              <View style={styles.clock}><Clock size={26} color={colors.warning} /></View>
              <AppText weight="extrabold" style={styles.successTitle}>Withdrawal requested</AppText>
              <AppText style={styles.successBody}>
                Request <AppText style={styles.mono}>{result.id}</AppText> for <AppText weight="bold">{formatMoney(result.amount)}</AppText> is {result.status}. Net payout <AppText weight="bold">{formatMoney(result.netPayout)}</AppText> after fee.
              </AppText>
              <AppText style={styles.successNote}>Funds stay reserved until an admin completes the BEP20 payout. You will see the transaction hash when status is completed.</AppText>
              <AppText style={styles.successNote}>
                Reserved balance is now <AppText weight="bold">{formatMoney(walletData.reserved)}</AppText> and available balance is <AppText weight="bold">{formatMoney(walletData.available)}</AppText>.
              </AppText>
              <View style={styles.actions}>
                <Button onPress={() => go(`/app/withdrawals/${result.id}`)} style={styles.action}>View request</Button>
                <Button variant="secondary" onPress={() => go('/app/wallet')} style={styles.action}>Go to wallet</Button>
              </View>
            </View>
          </View>
        )}

        <View style={styles.card}>
          <AppText weight="bold" style={styles.cardTitle}>Balances</AppText>
          <View style={styles.pad}>
            <Balance label="Available" value={formatMoney(walletData.available)} />
            <Balance label="Reserved" value={formatMoney(walletData.reserved)} />
            <Balance label="Network" value="BEP20" />
            <Balance label="Fee rate" value={`${config.feePercent || '—'}%`} />
          </View>
        </View>
      </ScrollView>

      <Confirm
        open={confirming}
        submitting={submitting}
        amount={formatMoney({ amount: (form.values.amount || '0').trim() || '0', currency: 'USD' })}
        destination={destType?.label || 'USDT (BEP20)'}
        address={form.values.address}
        feePct={feePct}
        fee={feeLabel ? formatMoney(feeLabel) : '—'}
        net={netLabel ? formatMoney(netLabel) : '—'}
        onClose={() => setConfirming(false)}
        onConfirm={submit}
      />
    </View>
  );
}

function localBreakdown(amount: string, feePct: string | number | null | undefined) {
  if (!AMOUNT_PATTERN.test(amount) || feePct == null) return null;
  const amountCents = toCents(amount);
  const feeCents = Math.round((amountCents * Math.round(parseFloat(String(feePct)) * 100)) / 10000);
  return {
    fee: { amount: (feeCents / 100).toFixed(2), currency: 'USD' },
    netPayout: { amount: ((amountCents - feeCents) / 100).toFixed(2), currency: 'USD' },
  };
}

function feePercentText(value: string | number | null | undefined) {
  const n = Number(value);
  return Number.isFinite(n) ? `${n.toFixed(2)}%` : `${value}%`;
}

function StepBar({ current }: { current: number }) {
  return (
    <View accessibilityLabel="Progress" style={styles.track}>
      {STEPS.map((label, index) => {
        const done = index < current;
        const on = index === current;
        return (
          <Fragment key={label}>
            {index > 0 && <View style={styles.trackLine} />}
            <View style={styles.trackStep}>
              <View style={[styles.stepDot, on && styles.stepDotOn, done && styles.stepDotDone]}>
                <AppText weight="bold" style={on ? styles.stepNumOn : done ? styles.stepNumDone : styles.stepNum}>
                  {done ? '✓' : index + 1}
                </AppText>
              </View>
              <AppText weight="semibold" numberOfLines={1} style={on ? styles.stepLabelOn : styles.stepLabel}>{label}</AppText>
            </View>
          </Fragment>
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

function Field({ label, value, error, hint, prefix, onChangeText, placeholder, keyboardType, autoCapitalize, autoCorrect }: {
  label: string;
  value: string;
  error?: string;
  hint?: string;
  prefix?: string;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad';
  autoCapitalize?: 'none' | 'sentences';
  autoCorrect?: boolean;
  onChangeText: (text: string) => void;
}) {
  return (
    <View style={styles.field}>
      <AppText weight="semibold" style={styles.fieldLabel}>{label}</AppText>
      <View style={[styles.inputRow, error ? styles.inputBad : null]}>
        {!!prefix && <AppText weight="bold" style={styles.prefix}>{prefix}</AppText>}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.subtle}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          autoComplete="off"
          style={styles.input}
        />
      </View>
      {error ? <AppText style={styles.fieldError}>{error}</AppText> : hint ? <AppText style={styles.hint}>{hint}</AppText> : null}
    </View>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: 'neg' | 'pos' }) {
  const valueStyle = tone === 'neg' ? styles.neg : tone === 'pos' ? styles.pos : styles.miniValue;
  return (
    <View style={styles.mini}>
      <AppText style={styles.miniLabel}>{label}</AppText>
      <AppText weight="bold" style={valueStyle}>{value}</AppText>
    </View>
  );
}

function Receipt({ label, value, detail, total }: { label: string; value: string; detail?: string; total?: boolean }) {
  return (
    <View style={total ? styles.receiptTotal : styles.receipt}>
      <AppText style={styles.receiptLabel}>{label}</AppText>
      <View style={styles.receiptValue}>
        <AppText weight="bold" style={total ? styles.totalValue : styles.receiptText}>{value}</AppText>
        {!!detail && <AppText style={styles.address}>{detail}</AppText>}
      </View>
    </View>
  );
}

function Balance({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.balance}>
      <AppText style={styles.receiptLabel}>{label}</AppText>
      <AppText weight="semibold" style={styles.receiptText}>{value}</AppText>
    </View>
  );
}

function Confirm({ open, submitting, amount, destination, address, feePct, fee, net, onClose, onConfirm }: {
  open: boolean;
  submitting: boolean;
  amount: string;
  destination: string;
  address: string;
  feePct?: string | number | null;
  fee: string;
  net: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const insets = useSafeAreaInsets();
  const pad = { paddingBottom: Math.max(insets.bottom, 16) };
  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <AppText weight="bold" style={styles.sheetTitle}>Confirm withdrawal</AppText>
          </View>
          <ScrollView contentContainerStyle={[styles.sheetBody, pad]}>
            <AppText style={styles.confirmLead}>Please check these details. Withdrawals to a wrong address cannot be reversed.</AppText>
            <AppText weight="bold" style={styles.metricLabel}>Amount reserved</AppText>
            <AppText weight="extrabold" style={styles.confirmAmount}>{amount}</AppText>
            <Kv label="Destination" value={destination} />
            <Kv label="Address" value={address} mono />
            <Kv label={`Fee (${feePct || '—'}%)`} value={fee} />
            <Kv label="Net payout" value={net} />
            <Kv label="Balance after request" value="Full amount moves to reserved until admin pays" />
            <View style={styles.actions}>
              <Button variant="secondary" disabled={submitting} onPress={onClose} style={styles.action}>Go back</Button>
              <Button loading={submitting} onPress={onConfirm} style={styles.action}>
                <ShieldCheck size={16} color={colors.white} />
                <AppText weight="semibold" style={styles.btnLight}>Confirm withdrawal</AppText>
              </Button>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Kv({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.kv}>
      <AppText style={styles.kvLabel}>{label}</AppText>
      <AppText weight="semibold" style={mono ? styles.kvMono : styles.kvValue}>{value}</AppText>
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
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  h1: { color: colors.ink, fontSize: 30, letterSpacing: -1, lineHeight: 34 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  stats: { marginTop: 8, borderTopWidth: 1, borderTopColor: '#eef1f6' },
  statRow: { flexDirection: 'row' },
  stat: { flex: 1, minWidth: 0, paddingTop: 14, paddingBottom: 12, paddingLeft: 14, gap: 4 },
  statEdge: { flex: 1, minWidth: 0, paddingTop: 14, paddingBottom: 12, paddingRight: 12, gap: 4, borderRightWidth: 1, borderRightColor: '#eef1f6' },
  statWide: { paddingTop: 12, paddingBottom: 4, gap: 4, borderTopWidth: 1, borderTopColor: '#eef1f6' },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 20, letterSpacing: -0.4 },
  statRange: { color: colors.ink, fontSize: 20, letterSpacing: -0.4 },
  track: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  trackLine: { flex: 1, height: 2, borderRadius: 2, backgroundColor: '#d5dbe6', marginHorizontal: 6, minWidth: 8 },
  trackStep: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  stepDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf0f5' },
  stepDotOn: { backgroundColor: colors.royal },
  stepDotDone: { backgroundColor: colors.successSoft },
  stepNum: { color: colors.subtle, fontSize: 12 },
  stepNumOn: { color: colors.white, fontSize: 12 },
  stepNumDone: { color: colors.success, fontSize: 13 },
  stepLabel: { color: colors.subtle, fontSize: 13 },
  stepLabelOn: { color: colors.ink, fontSize: 13 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardTitle: { color: colors.ink, fontSize: 16, paddingHorizontal: 16, paddingTop: 16 },
  pad: { padding: 16, gap: 12 },
  field: { gap: 6 },
  fieldLabel: { color: colors.ink, fontSize: 14 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, backgroundColor: colors.white, paddingHorizontal: 12 },
  inputBad: { borderColor: colors.danger },
  prefix: { color: colors.muted, fontSize: 16, marginRight: 4 },
  input: { flex: 1, height: 48, color: colors.ink, fontSize: 16, fontFamily: fonts.medium },
  fieldError: { color: colors.danger, fontSize: 13 },
  hint: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { color: colors.ink, fontSize: 13 },
  calculating: { color: colors.muted, fontSize: 13 },
  preview: { borderRadius: 16, borderWidth: 1, borderColor: '#d7e4ff', backgroundColor: '#f5f8ff', padding: 14, gap: 10 },
  mini: { gap: 2 },
  miniLabel: { color: colors.subtle, fontSize: 12 },
  miniValue: { color: colors.ink, fontSize: 16 },
  neg: { color: colors.danger, fontSize: 16 },
  pos: { color: colors.success, fontSize: 16 },
  exceeds: { color: colors.danger, fontSize: 12, marginTop: 2 },
  receipt: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  receiptTotal: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 14 },
  receiptLabel: { color: colors.muted, fontSize: 14 },
  receiptValue: { flex: 1, alignItems: 'flex-end' },
  receiptText: { color: colors.ink, fontSize: 14, textAlign: 'right' },
  totalValue: { color: colors.royal, fontSize: 22, letterSpacing: -0.4, textAlign: 'right' },
  address: { color: colors.subtle, fontSize: 12, textAlign: 'right', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
  success: { alignItems: 'center', padding: 20, gap: 10 },
  clock: { width: 52, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.warningSoft },
  successTitle: { color: colors.ink, fontSize: 22, textAlign: 'center' },
  successBody: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  successNote: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  mono: { color: colors.ink, fontVariant: ['tabular-nums'] },
  balance: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(11, 20, 48, 0.36)' },
  sheet: { maxHeight: '88%', backgroundColor: colors.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 8 },
  sheetHead: { paddingHorizontal: 18, paddingVertical: 12 },
  sheetTitle: { color: colors.ink, fontSize: 18 },
  sheetBody: { paddingHorizontal: 18, gap: 8 },
  confirmLead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  metricLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center', marginTop: 8 },
  confirmAmount: { color: colors.ink, fontSize: 32, letterSpacing: -0.6, textAlign: 'center' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: colors.border },
  kvLabel: { color: colors.muted, fontSize: 14, flexShrink: 0 },
  kvValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  kvMono: { color: colors.ink, fontSize: 12, textAlign: 'right', flexShrink: 1 },
  btnLight: { color: colors.white, fontSize: 14 },
});
