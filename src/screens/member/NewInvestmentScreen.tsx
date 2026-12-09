import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  ArrowRight, CalendarClock, Check, CircleCheck, Coins, Flag, Info, Lock, Minus, Plus, ShieldCheck, Sparkles, Target, TrendingUp, Wallet, Zap,
} from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { BrandMark } from '../../components/Brand';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { config } from '../../config';
import { formatPercent, titleCase } from '../../lib/format';
import { AMOUNT_PATTERN, formatMoney, fromCents, money, toCents, type Money } from '../../lib/money';
import { invalidate, useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { CreatedInvestment, PackageDef, PlanQuote } from '../../services/member';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';

const STEP_CENTS = 5000;
const TONES = [
  { t1: '#2f8fe0', t2: '#73C9FF', soft: '#eef8ff', card: ['#1b6fc0', '#2f8fe0', '#73C9FF'] },
  { t1: '#1854C7', t2: '#4aa8f0', soft: '#eef4ff', card: ['#0f2a66', '#1854C7', '#4aa8f0'] },
  { t1: '#102244', t2: '#1854C7', soft: '#eef1f8', card: ['#081530', '#102244', '#1854C7'] },
] as const;

const short = (value?: Money) => formatMoney(value).replace('.00', '');
const toneOf = (index: number) => TONES[Math.max(0, index) % TONES.length];
const isOpen = (pkg: PackageDef) => pkg.unlimited || !pkg.maxAmount;
const usd = (n: string | number) => `$${Number(n).toLocaleString('en-US')}`;

function packageRangeLabel(pkg: PackageDef) {
  if (isOpen(pkg)) return `${short(pkg.minAmount)}+`;
  return `${short(pkg.minAmount)} – ${short(pkg.maxAmount)}`;
}

function isMultipleOf50(amount: string) {
  return toCents(amount) % STEP_CENTS === 0;
}

function amountInPackage(amount: string, pkg?: PackageDef | null) {
  if (!pkg || !AMOUNT_PATTERN.test(String(amount || '').trim())) return false;
  const cents = toCents(amount);
  const floor = Math.max(toCents('50.00'), toCents(pkg.minAmount.amount));
  if (cents < floor) return false;
  if (cents % STEP_CENTS !== 0) return false;
  if (!pkg.unlimited && pkg.maxAmount && cents > toCents(pkg.maxAmount.amount)) return false;
  return true;
}

function packageEstimates(amount: string, pkg?: PackageDef | null) {
  const mult = pkg?.payoutMultiplier ?? pkg?.multiplier;
  if (!pkg?.dailyRoiPercent || mult == null || !AMOUNT_PATTERN.test(String(amount || '').trim())) return null;
  const principal = toCents(amount);
  const target = Math.round(principal * Number(mult));
  const daily = Math.round((target * Math.round(parseFloat(String(pkg.dailyRoiPercent)) * 100)) / 10000);
  return {
    daily: money(fromCents(daily)),
    target: money(fromCents(target)),
    dailyRoiPercent: String(Number(pkg.dailyRoiPercent).toFixed(2)),
    multiplier: Number(mult),
  };
}

function quickAmounts(pkg?: PackageDef | null) {
  if (!pkg) return [];
  const min = Math.max(5000, toCents(pkg.minAmount.amount));
  const max = isOpen(pkg) ? null : toCents(pkg.maxAmount?.amount);
  const picks = [min, 10000, 25000, 50000, 100000, 250000, 500000, max].filter((cents): cents is number => cents != null && cents >= min && (max == null || cents <= max) && cents % STEP_CENTS === 0);
  return [...new Set(picks)].sort((a, b) => a - b).slice(0, 5).map(cents => fromCents(cents).replace(/\.00$/, ''));
}

function sliderRange(pkg: PackageDef) {
  const min = Math.max(50, Math.ceil(Number(pkg.minAmount.amount) / 50) * 50);
  const max = isOpen(pkg) ? Math.max(10000, min * 20) : Math.floor(Number(pkg.maxAmount?.amount) / 50) * 50;
  return { min, max: Math.max(min, max) };
}

type QuoteError = { code?: string; message?: string } | null;

export function NewInvestmentScreen() {
  const { go } = useMemberNav();
  const [packageId, setPackageId] = useState('');
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState<PlanQuote | null>(null);
  const [quoteError, setQuoteError] = useState<QuoteError>(null);
  const [quoting, setQuoting] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [investment, setInvestment] = useState<CreatedInvestment | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<unknown>(null);

  const packagesQ = useQuery(['packages'], () => api.packages.list());
  const walletQ = useQuery(['wallet', 'summary'], () => api.wallet.summary());
  const packages = useMemo(() => packagesQ.data?.items || [], [packagesQ.data]);
  const selected = packages.find(pkg => pkg.id === packageId) || null;
  const available = walletQ.data?.available || null;
  const selIndex = selected ? packages.indexOf(selected) : 0;
  const tone = toneOf(selIndex);
  const est = quote && selected ? packageEstimates(amount, selected) : null;

  useEffect(() => {
    if (!packageId && packages.length) {
      setPackageId(packages[0].id);
      setAmount(packages[0].minAmount.amount.replace(/\.00$/, ''));
    }
  }, [packages, packageId]);

  useEffect(() => {
    setQuote(null);
    setQuoteError(null);
    const value = amount.trim();
    if (!value || !selected) return undefined;
    if (!AMOUNT_PATTERN.test(value)) {
      setQuoteError({ message: 'Enter a valid amount, e.g. 50, 100, or 150' });
      return undefined;
    }
    if (!isMultipleOf50(value)) {
      setQuoteError({ code: 'AMOUNT_STEP', message: 'Amount must be a multiple of $50 (e.g. 50, 100, 150).' });
      return undefined;
    }
    if (!amountInPackage(value, selected)) {
      const min = formatMoney(selected.minAmount);
      const max = isOpen(selected) ? null : formatMoney(selected.maxAmount);
      const above = max && toCents(value) > toCents(selected.maxAmount?.amount);
      setQuoteError({
        code: above ? 'AMOUNT_ABOVE_MAXIMUM' : 'AMOUNT_BELOW_MINIMUM',
        message: above ? `Maximum for ${selected.name} is ${max}.` : `Minimum for ${selected.name} is ${min}.`,
      });
      return undefined;
    }
    let active = true;
    setQuoting(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.plan.quote(value);
        if (active) setQuote(res);
      } catch (err) {
        if (active) setQuoteError(err as QuoteError);
      } finally {
        if (active) setQuoting(false);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); setQuoting(false); };
  }, [amount, selected]);

  function choosePackage(pkg: PackageDef) {
    if (pkg.id === packageId) return;
    setPackageId(pkg.id);
    if (!amountInPackage(amount.trim(), pkg)) setAmount(pkg.minAmount.amount.replace(/\.00$/, ''));
    setActionError(null);
  }

  function bump(dir: number) {
    if (!selected) return;
    const minC = Math.max(STEP_CENTS, toCents(selected.minAmount.amount));
    const maxC = isOpen(selected) ? Infinity : toCents(selected.maxAmount?.amount);
    const cur = AMOUNT_PATTERN.test(amount.trim()) ? toCents(amount.trim()) : minC;
    const snapped = Math.round(cur / STEP_CENTS) * STEP_CENTS;
    const next = Math.min(maxC, Math.max(minC, snapped + dir * STEP_CENTS));
    setAmount(fromCents(next).replace(/\.00$/, ''));
  }

  function openReview() {
    setActionError(null);
    setAgreed(false);
    setReviewing(true);
  }

  async function createInvestment() {
    setBusy(true);
    setActionError(null);
    try {
      const created = await api.investments.create({ packageId, amount: amount.trim() });
      setInvestment(created);
      invalidate('investments', 'dashboard', 'wallet', 'notifications', 'earnings');
      await walletQ.refetch();
      setReviewing(false);
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setInvestment(null);
    setActionError(null);
    if (packages[0]) {
      setPackageId(packages[0].id);
      setAmount(packages[0].minAmount.amount.replace(/\.00$/, ''));
    }
  }

  if (packagesQ.loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.royal} />
        <AppText style={styles.loadingText}>Loading packages…</AppText>
      </View>
    );
  }

  if (packagesQ.error) {
    return (
      <View style={styles.pad}>
        <View style={styles.panel}>
          <Alert tone="danger">{errorMessage(packagesQ.error)}</Alert>
          <Button variant="secondary" onPress={packagesQ.refetch}>Try again</Button>
        </View>
      </View>
    );
  }

  const maxRoi = Math.max(...packages.map(pkg => Number(pkg.dailyRoiPercent) || 0));
  const amountError = quoteError && quoteError.code !== 'AMOUNT_IN_UNCONFIGURED_BAND' ? errorMessage(quoteError) : undefined;
  const exceedsWallet = !!(quote && available && toCents(quote.amount.amount) > toCents(available.amount));
  const validAmount = !!(selected && AMOUNT_PATTERN.test(amount.trim()));
  const amountLabel = validAmount ? usd(Number(amount)) : '$0';
  const multiplier = est?.multiplier || Number(selected?.multiplier) || 1;
  const range = selected ? sliderRange(selected) : { min: 50, max: 100 };
  const sliderValue = Math.min(range.max, Math.max(range.min, Math.round((Number(amount) || range.min) / 50) * 50));
  const atMin = !!(validAmount && selected && toCents(amount.trim()) <= Math.max(STEP_CENTS, toCents(selected.minAmount.amount)));
  const atMax = !!(validAmount && selected && !isOpen(selected) && toCents(amount.trim()) >= toCents(selected.maxAmount?.amount));
  const canBuy = Boolean(quote) && !quoting && !exceedsWallet;
  const walletAfter = quote && available && !exceedsWallet ? money(fromCents(toCents(available.amount) - toCents(quote.amount.amount))) : null;

  if (investment) {
    const idx = Math.max(0, packages.findIndex(pkg => pkg.id === investment.packageId));
    const pkg = packages[idx] || selected || { id: '', name: investment.packageName || 'Package', minAmount: investment.amount || { amount: '0.00', currency: 'USD' }, multiplier: investment.multiplier };
    const doneEst = packageEstimates(String(investment.amount?.amount || amount), pkg);
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.successScroll}>
        <View style={styles.success}>
          <View style={styles.checkWrap}>
            <View style={styles.checkCircle}><Check size={36} color={colors.white} strokeWidth={3} /></View>
          </View>
          <AppText weight="extrabold" style={styles.successTitle}>Package <AppText serif style={styles.successEm}>active!</AppText></AppText>
          <AppText style={styles.successBody}>
            Your {investment.packageName || pkg.name} of {formatMoney(investment.amount)} was paid from your wallet. Daily credits start after 24 hours.
          </AppText>
          <View style={styles.receipt}>
            <Row label="Investment ID" value={investment.investmentId || investment.id} />
            <Row label="Target payout" value={formatMoney(investment.targetReturn)} />
            <Row label="Payment" value={investment.paymentMethod || 'wallet'} />
            <View style={styles.row}>
              <AppText style={styles.rowLabel}>Status</AppText>
              <StatusBadge status={investment.status || ''} />
            </View>
          </View>
          <Button onPress={() => go(`/app/investments/${investment.id}`)}>
            <AppText weight="semibold" style={styles.btnLight}>View my package</AppText>
            <ArrowRight size={17} color={colors.white} />
          </Button>
          <Button variant="secondary" onPress={startOver}>Buy another</Button>
          <Pressable onPress={() => go('/app/wallet')}><AppText weight="bold" style={styles.link}>Go to wallet</AppText></Pressable>
          <PreviewCard pkg={pkg} index={idx} amountLabel={formatMoney(investment.amount).replace('.00', '')} est={doneEst} stamp="Active" />
        </View>
      </ScrollView>
    );
  }

  const numBg = { backgroundColor: tone.t1 };
  const roundBg = { backgroundColor: tone.soft };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <View style={styles.kicker}><Sparkles size={14} color={colors.royal} /><AppText weight="bold" style={styles.kickerText}>Buy a package</AppText></View>
          <AppText weight="extrabold" style={styles.h1}>Build your <AppText serif style={styles.em}>investment.</AppText></AppText>
          <AppText style={styles.lead}>Three quick steps: pick a package, set your amount, check what you get. Paid from your wallet in one tap.</AppText>
          <View style={styles.walletBox}>
            <View style={styles.walletIcon}><Wallet size={18} color={colors.white} /></View>
            <View style={styles.flex}>
              <AppText weight="semibold" style={styles.walletLabel}>Wallet available</AppText>
              <AppText weight="extrabold" style={styles.walletAmt}>{available ? formatMoney(available) : '—'}</AppText>
            </View>
            <Pressable onPress={() => go('/app/deposit')}><AppText weight="bold" style={styles.link}>Add funds</AppText></Pressable>
          </View>
        </View>

        {packages.length === 0 ? (
          <View style={styles.panel}>
            <AppText weight="bold" style={styles.stateTitle}>No packages available</AppText>
            <AppText style={styles.stateBody}>There are no active packages right now. Please check back later.</AppText>
          </View>
        ) : (
          <>
            <View style={styles.step}>
              <View style={styles.stepHead}>
                <View style={[styles.num, numBg]}><AppText weight="extrabold" style={styles.numText}>1</AppText></View>
                <AppText weight="extrabold" style={styles.h2}>Choose a package</AppText>
                {!!packagesQ.data?.note && <Info size={15} color={colors.subtle} />}
              </View>
              {!!packagesQ.data?.note && <AppText style={styles.note}>{packagesQ.data.note}</AppText>}
              <View style={styles.tiers}>
                {packages.map((pkg, index) => {
                  const on = pkg.id === packageId;
                  const look = toneOf(index);
                  const tierOn = { borderColor: look.t1, backgroundColor: look.soft };
                  const checkOn = { backgroundColor: look.t1, borderColor: look.t1 };
                  const dotOn = { backgroundColor: look.t1 };
                  const roiOn = { color: look.t1, fontSize: 16 };
                  return (
                    <Pressable key={pkg.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => choosePackage(pkg)} style={[styles.tier, on ? tierOn : null]}>
                      <View style={[styles.tierCheck, on ? checkOn : null]}>
                        {on && <Check size={13} color={colors.white} strokeWidth={3.5} />}
                      </View>
                      {packages.length > 1 && Number(pkg.dailyRoiPercent) === maxRoi && (
                        <View style={styles.ribbon}><AppText weight="extrabold" style={styles.ribbonText}>Highest ROI</AppText></View>
                      )}
                      <View style={[styles.tierDot, dotOn]}><AppText serif style={styles.tierInitial}>{pkg.name.charAt(0)}</AppText></View>
                      <AppText weight="extrabold" style={styles.tierName}>{pkg.name}</AppText>
                      <AppText style={styles.tierRoi}><AppText weight="extrabold" style={roiOn}>{pkg.dailyRoiPercent != null ? formatPercent(pkg.dailyRoiPercent) : '—'}</AppText> daily</AppText>
                      <View style={styles.metaRow}>
                        <AppText weight="bold" style={styles.meta}>{pkg.multiplier != null ? `${pkg.multiplier}X cap` : 'Cap —'}</AppText>
                        <AppText weight="bold" style={styles.meta}>{packageRangeLabel(pkg)}</AppText>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {selected && (
              <View style={styles.step}>
                <View style={styles.stepHead}>
                  <View style={[styles.num, numBg]}><AppText weight="extrabold" style={styles.numText}>2</AppText></View>
                  <AppText weight="extrabold" style={styles.h2}>Set your amount</AppText>
                </View>
                <AppText style={styles.stepNote}>{packageRangeLabel(selected)} · steps of $50</AppText>
                <View style={[styles.amountBox, amountError ? styles.amountErr : null]}>
                  <Pressable accessibilityLabel="Decrease by $50" disabled={atMin} onPress={() => bump(-1)} style={[styles.round, roundBg, atMin && styles.off]}>
                    <Minus size={20} color={tone.t1} strokeWidth={2.6} />
                  </Pressable>
                  <View style={styles.amountField}>
                    <AppText weight="bold" style={styles.dollar}>$</AppText>
                    <TextInput
                      value={amount}
                      onChangeText={setAmount}
                      keyboardType="decimal-pad"
                      accessibilityLabel="Amount in USD"
                      style={styles.amountInput}
                    />
                  </View>
                  <Pressable accessibilityLabel="Increase by $50" disabled={atMax} onPress={() => bump(1)} style={[styles.round, roundBg, atMax && styles.off]}>
                    <Plus size={20} color={tone.t1} strokeWidth={2.6} />
                  </Pressable>
                </View>
                <AppText style={amountError ? styles.err : styles.hint}>
                  {amountError || (walletAfter ? `Wallet after purchase: ${formatMoney(walletAfter)}` : 'Type an amount or use − / +')}
                </AppText>
                <AmountSlider min={range.min} max={range.max} value={sliderValue} color={tone.t1} onChange={setAmount} />
                <View style={styles.sliderEnds}>
                  <AppText weight="semibold" style={styles.sliderEnd}>{usd(range.min)}</AppText>
                  <AppText weight="semibold" style={styles.sliderEnd}>{isOpen(selected) ? `${usd(range.max)}+` : usd(range.max)}</AppText>
                </View>
                <View style={styles.chips}>
                  {quickAmounts(selected).map(pick => {
                    const on = amount.trim() === pick;
                    const chipOn = { backgroundColor: tone.t1, borderColor: tone.t1 };
                    return (
                      <Pressable key={pick} onPress={() => setAmount(pick)} style={[styles.chip, on ? chipOn : null]}>
                        <AppText weight="bold" style={on ? styles.chipOn : styles.chipOff}>{usd(pick)}</AppText>
                      </Pressable>
                    );
                  })}
                  <MaxChip selected={selected} available={available} amount={amount} tone={tone.t1} onPick={setAmount} />
                </View>
                {quoteError?.code === 'AMOUNT_IN_UNCONFIGURED_BAND' && <Alert tone="danger" title="Amount not available">{errorMessage(quoteError)}</Alert>}
                {exceedsWallet && !amountError && (
                  <View style={styles.warn}>
                    <Wallet size={18} color="#d4572a" />
                    <AppText style={styles.warnText}>You need {formatMoney(quote?.amount)} but only {formatMoney(available)} is available.</AppText>
                    <Button onPress={() => go('/app/deposit')}>Deposit</Button>
                  </View>
                )}
              </View>
            )}

            {selected && (
              <View style={styles.step}>
                <View style={styles.stepHead}>
                  <View style={[styles.num, numBg]}><AppText weight="extrabold" style={styles.numText}>3</AppText></View>
                  <AppText weight="extrabold" style={styles.h2}>What you get</AppText>
                  {quoting && <AppText weight="semibold" style={styles.stepNote}>Calculating…</AppText>}
                </View>
                <View style={styles.stats}>
                  <View style={styles.statRow}>
                    <Stat icon={<Coins size={18} color={tone.t1} />} label="Est. daily credit" value={est ? formatMoney(est.daily) : '—'} soft={tone.soft} />
                    <Stat icon={<Target size={18} color={tone.t1} />} label={`Target payout · ${multiplier}X`} value={est ? formatMoney(est.target) : '—'} soft={tone.soft} />
                  </View>
                  <Stat icon={<TrendingUp size={18} color={tone.t1} />} label="Daily ROI (of target)" value={selected.dailyRoiPercent != null ? formatPercent(selected.dailyRoiPercent) : '—'} soft={tone.soft} />
                </View>
                <View style={styles.time}>
                  <Time icon={<Zap size={15} color={colors.white} />} title="Today" body="Paid from wallet, package active" first tint={tone.t1} />
                  <Time icon={<CalendarClock size={15} color={tone.t1} />} title="After 24h" body={`First credit ${est ? formatMoney(est.daily) : ''}`} tint={tone.t1} />
                  <Time icon={<Coins size={15} color={tone.t1} />} title="Every business day" body={est ? `+${formatMoney(est.daily)}` : 'Daily credit'} tint={tone.t1} />
                  <Time icon={<Flag size={15} color={tone.t1} />} title="Target reached" body={est ? `${formatMoney(est.target)} · credits stop` : 'Credits stop'} tint={tone.t1} />
                </View>
              </View>
            )}

            {selected && (
              <View style={styles.step}>
                <PreviewCard pkg={selected} index={selIndex} amountLabel={amountLabel} est={est} />
                <View style={styles.rows}>
                  <Row label="Package" value={selected.name} />
                  <Row label="Daily ROI" value={selected.dailyRoiPercent != null ? formatPercent(selected.dailyRoiPercent) : '—'} />
                  <Row label="Target payout" value={est ? formatMoney(est.target) : '—'} />
                  <Row label="Total from wallet" value={quote && !quoting ? formatMoney(quote.amount) : amountLabel} />
                </View>
                <View style={styles.fine}>
                  <Lock size={12} color={colors.subtle} />
                  <AppText style={styles.fineText}>Terms lock at purchase. Returns are not guaranteed.</AppText>
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {selected && (
        <View style={styles.bar}>
          <View style={styles.flex}>
            <AppText weight="semibold" style={styles.barName}>{selected.name}</AppText>
            <AppText weight="extrabold" style={styles.barAmt}>{quote && !quoting ? formatMoney(quote.amount) : amountLabel}</AppText>
          </View>
          <Button disabled={!canBuy} onPress={openReview}>
            <AppText weight="semibold" style={styles.btnLight}>Review & buy</AppText>
            <ArrowRight size={17} color={colors.white} />
          </Button>
        </View>
      )}

      <Modal visible={reviewing} animationType="slide" transparent onRequestClose={() => { if (!busy) setReviewing(false); }}>
        <View style={styles.modalScrim}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <AppText weight="bold" style={styles.h2}>Review your order</AppText>
              <Pressable disabled={busy} onPress={() => setReviewing(false)}><AppText weight="bold" style={styles.link}>Close</AppText></Pressable>
            </View>
            {selected && quote && (
              <ScrollView contentContainerStyle={styles.sheetBody}>
                <PreviewCard pkg={selected} index={selIndex} amountLabel={formatMoney(quote.amount).replace('.00', '')} est={est} />
                <View style={styles.rows}>
                  <Row label="Package" value={`${selected.name} · ${packageRangeLabel(selected)}`} />
                  <Row label="Investment amount" value={formatMoney(quote.amount)} />
                  <Row label="Est. daily credit" value={formatMoney(est?.daily)} />
                  <Row label="Daily ROI (of target)" value={formatPercent(est?.dailyRoiPercent || selected.dailyRoiPercent)} />
                  <Row label={`Target payout (${multiplier}X)`} value={formatMoney(est?.target)} />
                  <Row label="Wallet available" value={available ? formatMoney(available) : '—'} />
                  {walletAfter && <Row label="Wallet after purchase" value={formatMoney(walletAfter)} />}
                </View>
                <View style={styles.notes}>
                  <Note icon={<ShieldCheck size={16} color={colors.royal} />} text="Terms are locked at purchase. Later package edits apply only to new purchases." />
                  <Note icon={<CircleCheck size={16} color={colors.royal} />} text="The full amount is taken from your wallet and the package becomes active immediately." />
                  <Note icon={<Info size={16} color={colors.royal} />} text="Daily % applies to the target payout and stops at the target. Returns are not guaranteed." />
                </View>
                <Checkbox checked={agreed} onChange={setAgreed} label={<AppText style={styles.agree}>I have checked the details and want to buy this package.</AppText>} />
                {exceedsWallet && (
                  <Alert tone="danger" title="Insufficient balance">
                    <AppText style={styles.alertBody}>Deposit at least {formatMoney(quote.amount)} before buying.</AppText>
                    <Pressable onPress={() => { setReviewing(false); go('/app/deposit'); }}><AppText weight="bold" style={styles.link}>Go to deposit</AppText></Pressable>
                  </Alert>
                )}
                {actionError ? <Alert tone="danger">{errorMessage(actionError)}</Alert> : null}
                <View style={styles.reviewActions}>
                  <Button variant="secondary" disabled={busy} onPress={() => setReviewing(false)}>Edit</Button>
                  <Button disabled={!agreed || busy || exceedsWallet} onPress={createInvestment}>
                    <AppText weight="semibold" style={styles.btnLight}>{busy ? 'Processing…' : `Confirm & pay ${formatMoney(quote.amount)}`}</AppText>
                  </Button>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const STATUS_TONES: Record<string, 'green' | 'amber' | 'blue' | 'red' | 'gray'> = {
  active: 'green', credited: 'green', completed: 'green', confirmed: 'green', verified: 'green', open: 'blue', qualifying: 'green',
  pending: 'amber', pending_payment: 'amber', pending_activation: 'amber', awaiting_payment: 'amber', submitted: 'blue', processing: 'blue',
  rejected: 'red', failed: 'red', cancelled: 'gray', capped: 'gray', closed: 'gray',
};

const BADGE = {
  green: { bg: colors.successSoft, fg: colors.success, border: '#c6f2d6' },
  amber: { bg: colors.warningSoft, fg: colors.warning, border: colors.warningBorder },
  blue: { bg: '#eef4ff', fg: colors.royal, border: '#d3defd' },
  red: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerBorder },
  gray: { bg: '#f4f6f8', fg: colors.muted, border: colors.border },
};

function StatusBadge({ status }: { status: string }) {
  const tone = BADGE[STATUS_TONES[status] || 'gray'];
  const box = { backgroundColor: tone.bg, borderColor: tone.border };
  const label = { color: tone.fg };
  return (
    <View style={[styles.badge, box]}>
      <AppText weight="semibold" style={[styles.badgeText, label]}>{titleCase(status)}</AppText>
    </View>
  );
}

function MaxChip({ selected, available, amount, tone, onPick }: { selected: PackageDef; available: Money | null; amount: string; tone: string; onPick: (value: string) => void }) {
  if (!available) return null;
  const maxC = isOpen(selected) ? Infinity : toCents(selected.maxAmount?.amount);
  const allC = Math.floor(Math.min(toCents(available.amount), maxC) / STEP_CENTS) * STEP_CENTS;
  if (allC < Math.max(STEP_CENTS, toCents(selected.minAmount.amount))) return null;
  const value = fromCents(allC).replace(/\.00$/, '');
  const on = amount.trim() === value;
  const chipOn = { backgroundColor: tone, borderColor: tone };
  return (
    <Pressable onPress={() => onPick(value)} style={[styles.chip, styles.chipDash, on ? chipOn : null]}>
      <AppText weight="bold" style={on ? styles.chipOn : styles.chipOff}>Max {usd(value)}</AppText>
    </Pressable>
  );
}

function AmountSlider({ min, max, value, color, onChange }: { min: number; max: number; value: number; color: string; onChange: (value: string) => void }) {
  const [width, setWidth] = useState(0);
  const pct = max > min ? (value - min) / (max - min) : 1;
  function pick(x: number) {
    if (!width || max <= min) return;
    const ratio = Math.min(1, Math.max(0, x / width));
    const stepped = Math.round((min + ratio * (max - min)) / 50) * 50;
    onChange(String(Math.min(max, Math.max(min, stepped))));
  }
  const fill = { width: `${Math.round(pct * 100)}%` as const, backgroundColor: color };
  const thumb = { left: Math.max(0, pct * Math.max(0, width - 26)), borderColor: color };
  return (
    <View
      accessibilityLabel="Adjust amount"
      style={styles.slider}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={event => pick(event.nativeEvent.locationX)}
      onResponderMove={event => pick(event.nativeEvent.locationX)}>
      <View style={styles.sliderTrack} />
      <View style={[styles.sliderFill, fill]} />
      <View style={[styles.thumb, thumb]} />
    </View>
  );
}

function Stat({ icon, label, value, soft }: { icon: ReactNode; label: string; value: string; soft: string }) {
  const box = { backgroundColor: soft };
  return (
    <View style={[styles.stat, box]}>
      {icon}
      <AppText weight="semibold" style={styles.statLabel}>{label}</AppText>
      <AppText weight="extrabold" style={styles.statValue}>{value}</AppText>
    </View>
  );
}

function Time({ icon, title, body, first, tint }: { icon: ReactNode; title: string; body: string; first?: boolean; tint: string }) {
  const iconOn = first ? { backgroundColor: tint, borderColor: tint } : null;
  return (
    <View style={styles.timeRow}>
      <View style={[styles.timeIcon, iconOn]}>{icon}</View>
      <View style={styles.flex}>
        <AppText weight="bold" style={styles.timeTitle}>{title}</AppText>
        <AppText style={styles.timeBody}>{body}</AppText>
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText style={styles.rowLabel}>{label}</AppText>
      <AppText weight="semibold" style={styles.rowValue}>{value}</AppText>
    </View>
  );
}

function Note({ icon, text }: { icon: ReactNode; text: string }) {
  return <View style={styles.noteRow}>{icon}<AppText style={styles.noteText}>{text}</AppText></View>;
}

function PreviewCard({ pkg, index, amountLabel, est, stamp }: { pkg: PackageDef; index: number; amountLabel: string; est: ReturnType<typeof packageEstimates>; stamp?: string }) {
  const look = toneOf(index);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const gradId = `card-${pkg.id}-${index}`;
  return (
    <View
      style={styles.preview}
      onLayout={event => {
        const width = Math.round(event.nativeEvent.layout.width);
        const height = Math.round(event.nativeEvent.layout.height);
        setBox(current => (current.width === width && current.height === height ? current : { width, height }));
      }}>
      {box.width > 0 && box.height > 0 && (
        <Svg width={box.width} height={box.height} style={StyleSheetFill}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={look.card[0]} />
              <Stop offset="0.55" stopColor={look.card[1]} />
              <Stop offset="1" stopColor={look.card[2]} />
            </LinearGradient>
          </Defs>
          <Rect width={box.width} height={box.height} rx={24} fill={`url(#${gradId})`} />
        </Svg>
      )}
      <View style={styles.previewTop}>
        <View style={styles.brandRow}><BrandMark size={26} /><AppText weight="bold" style={styles.brandName}>{config.brandName}</AppText></View>
        <AppText weight="bold" style={styles.tierTag}>Tier {String(index + 1).padStart(2, '0')}</AppText>
      </View>
      <AppText style={styles.previewLabel}>Investment</AppText>
      <AppText weight="extrabold" style={styles.previewAmt}>{amountLabel}</AppText>
      <View style={styles.previewFoot}>
        <Foot label="Package" value={pkg.name} />
        <Foot label="Daily" value={est ? formatMoney(est.daily) : '—'} />
        <Foot label={`Target ${pkg.multiplier != null ? `${pkg.multiplier}X` : ''}`} value={est ? formatMoney(est.target) : '—'} />
      </View>
      {!!stamp && <View style={styles.stamp}><Check size={14} color={colors.white} strokeWidth={3} /><AppText weight="bold" style={styles.stampText}>{stamp}</AppText></View>}
    </View>
  );
}

function Foot({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.foot}>
      <AppText style={styles.footLabel}>{label}</AppText>
      <AppText weight="bold" style={styles.footValue}>{value}</AppText>
    </View>
  );
}

const StyleSheetFill = { position: 'absolute' as const, left: 0, top: 0 };

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 16, paddingBottom: 24 },
  successScroll: { padding: 18, paddingBottom: 40 },
  pad: { padding: 18 },
  flex: { flex: 1, minWidth: 0 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: colors.muted, fontSize: 15 },
  panel: { backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 12 },
  head: { padding: 20, borderRadius: 26, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, gap: 8 },
  kicker: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: '#d8e4f7' },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  h1: { fontSize: 32, letterSpacing: -1, color: colors.ink, marginTop: 6 },
  em: { fontSize: 34, color: colors.royal },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  walletBox: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.border },
  walletIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.royal },
  walletLabel: { color: colors.subtle, fontSize: 12 },
  walletAmt: { color: colors.ink, fontSize: 20, letterSpacing: -0.4 },
  link: { color: colors.royal, fontSize: 14 },
  step: { padding: 16, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, gap: 12 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.white, fontSize: 14 },
  h2: { color: colors.ink, fontSize: 18, letterSpacing: -0.3, flex: 1 },
  stepNote: { color: colors.subtle, fontSize: 13 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  tiers: { gap: 12 },
  tier: { borderWidth: 1.5, borderColor: colors.border, borderRadius: 20, padding: 16, gap: 4 },
  tierCheck: { position: 'absolute', top: 12, right: 12, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#d6e0ef', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  ribbon: { position: 'absolute', top: 12, right: 42, backgroundColor: '#fff3d6', borderWidth: 1, borderColor: '#fbe2a6', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  ribbonText: { color: '#9a5b00', fontSize: 10 },
  tierDot: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  tierInitial: { color: colors.white, fontSize: 20 },
  tierName: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  tierRoi: { color: colors.muted, fontSize: 13 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  meta: { color: colors.muted, backgroundColor: '#f1f5fb', borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, fontSize: 12 },
  amountBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 26, borderWidth: 1.5, borderColor: '#dfe7f3' },
  amountErr: { borderColor: '#e5484d' },
  round: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  amountField: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dollar: { color: colors.subtle, fontSize: 28 },
  amountInput: { minWidth: 80, fontSize: 36, fontFamily: fonts.extrabold, color: colors.ink, textAlign: 'center', padding: 0 },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 13 },
  err: { textAlign: 'center', color: '#c62a2f', fontSize: 13 },
  slider: { height: 36, justifyContent: 'center' },
  sliderTrack: { height: 8, borderRadius: 8, backgroundColor: '#e6edf7' },
  sliderFill: { position: 'absolute', left: 0, height: 8, borderRadius: 8 },
  thumb: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: colors.white, borderWidth: 6 },
  sliderEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  sliderEnd: { color: colors.subtle, fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: { paddingHorizontal: 15, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#d9e3f3', backgroundColor: '#f7faff' },
  chipDash: { borderStyle: 'dashed' },
  chipOff: { color: colors.ink, fontSize: 14 },
  chipOn: { color: colors.white, fontSize: 14 },
  warn: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: '#fff4ef', borderWidth: 1, borderColor: '#fbd9cb' },
  warnText: { flex: 1, color: '#8a2a12', fontSize: 14, lineHeight: 20 },
  stats: { gap: 12 },
  statRow: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, minWidth: 0, borderRadius: 18, padding: 14, gap: 4 },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 6 },
  statValue: { color: colors.ink, fontSize: 20, letterSpacing: -0.4 },
  time: { gap: 12, marginTop: 8 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  timeIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, borderWidth: 2, borderColor: '#dbe5f4' },
  timeTitle: { color: colors.ink, fontSize: 14 },
  timeBody: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  preview: { borderRadius: 24, overflow: 'hidden', minHeight: 248, padding: 20, paddingBottom: 22, justifyContent: 'space-between' },
  previewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: { color: colors.white, fontSize: 14 },
  tierTag: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  previewLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 22 },
  previewAmt: { color: colors.white, fontSize: 36, letterSpacing: -1 },
  previewFoot: { flexDirection: 'row', gap: 10, marginTop: 18 },
  foot: { flex: 1 },
  footLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11 },
  footValue: { color: colors.white, fontSize: 13, marginTop: 2 },
  stamp: { position: 'absolute', right: 16, top: 64, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  stampText: { color: colors.white, fontSize: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: 12, marginTop: 0, paddingLeft: 16, paddingRight: 10, paddingVertical: 10, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  barName: { color: colors.subtle, fontSize: 12 },
  barAmt: { color: colors.ink, fontSize: 18, letterSpacing: -0.4 },
  btnLight: { color: colors.white, fontSize: 14.5 },
  modalScrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(11, 20, 48, 0.36)' },
  sheet: { maxHeight: '88%', backgroundColor: colors.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12 },
  sheetBody: { padding: 18, gap: 14, paddingBottom: 28 },
  rows: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  rowLabel: { color: colors.muted, fontSize: 14, flex: 1 },
  rowValue: { color: colors.ink, fontSize: 14, flex: 1, textAlign: 'right' },
  notes: { gap: 10 },
  noteRow: { flexDirection: 'row', gap: 8 },
  noteText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 },
  reviewActions: { gap: 10 },
  success: { backgroundColor: colors.white, borderRadius: 26, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 12, alignItems: 'stretch' },
  checkWrap: { alignSelf: 'center', width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  checkCircle: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.royal, alignItems: 'center', justifyContent: 'center' },
  fine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  fineText: { color: colors.subtle, fontSize: 12 },
  agree: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  alertBody: { color: colors.dangerText, fontSize: 14, lineHeight: 20 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12 },
  successTitle: { fontSize: 32, letterSpacing: -1, color: colors.ink, textAlign: 'center' },
  successEm: { fontSize: 34, color: colors.royal },
  successBody: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  receipt: { gap: 4, marginVertical: 6 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
