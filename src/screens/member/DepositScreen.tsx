import { useMemo, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { AlertCircle, AlertTriangle, Check, ChevronLeft, ChevronRight, Copy, Landmark, RefreshCw, Wallet } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate } from '../../lib/format';
import { formatMoney } from '../../lib/money';
import { invalidate, useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api, isDemoMode } from '../../services';
import { errorMessage } from '../../services/errors';
import type { Bep20Deposit, DepositPage } from '../../services/member';
import { colors } from '../../theme/colors';

function shortHash(value?: string | null, head = 8, tail = 6) {
  const s = String(value || '');
  if (s.length <= head + tail + 1) return s || '—';
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
}

export function DepositScreen() {
  const { go } = useMemberNav();
  const [depPage, setDepPage] = useState(1);
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyNote, setVerifyNote] = useState<{ tone: 'success' | 'info' | 'danger'; text: string } | null>(null);

  const addressQ = useQuery(['wallet', 'deposit-address'], () => api.wallet.depositAddress());
  const currenciesQ = useQuery(['wallet', 'deposit-currencies'], () => api.wallet.depositCurrencies());
  const depositsQ = useQuery(['wallet', 'bep20-deposits', depPage], () => api.wallet.bep20Deposits({ page: depPage }));
  const summary = useQuery(['wallet', 'summary'], () => api.wallet.summary());

  const address = addressQ.data?.address || '';
  const chain = addressQ.data?.chain || 'BEP20';
  const usdt = (currenciesQ.data || []).find(c => String(c.shortName).toUpperCase() === 'USDT');

  async function copyAddress() {
    if (!address) return;
    try {
      const result = await Share.share({ message: address });
      if (result.action !== Share.sharedAction) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  async function onVerify() {
    setVerifying(true);
    setVerifyNote(null);
    try {
      const res = await api.wallet.verifyDeposit({});
      const found = Number(res.depositsFound || 0) > 0;
      setVerifyNote({
        tone: found || res.message === 'No New Transactions Fetched' ? 'success' : 'info',
        text: found
          ? `${res.depositsFound} new deposit${res.depositsFound === 1 ? '' : 's'} credited to your available balance.`
          : (res.message === 'No New Transactions Fetched'
            ? 'No matching new transfer yet. Send USDT (BEP20) to your address, wait a minute, then try again.'
            : (res.message || 'Checked for deposits.')),
      });
      if (found) invalidate('wallet');
      else depositsQ.refetch();
    } catch (err) {
      const error = err as { message?: string };
      setVerifyNote({ tone: 'danger', text: errorMessage(err) });
      if (error.message === 'No BEP20 address for this user') addressQ.refetch();
    } finally {
      setVerifying(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <PageHeroDecor />
        <View style={styles.heroCopy}>
          <View style={styles.kicker}>
            <View style={styles.kickerBar} />
            <Landmark size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kickerText}>Transactions</AppText>
          </View>
          <View style={styles.titleRow}>
            <AppText weight="extrabold" style={styles.h1}>Deposit </AppText>
            <GradientSerif text={String(usdt?.shortName || 'USDT')} size={34} />
          </View>
          <AppText style={styles.lead}>Send USDT on BNB Smart Chain (BEP20) to your personal address, then verify to credit your wallet.</AppText>
        </View>
        <Button variant="secondary" onPress={() => go('/app/wallet')}>
          <Wallet size={16} color={colors.ink} />
          <AppText weight="semibold" style={styles.btnInk}>My wallet</AppText>
        </Button>
        <View style={styles.stats}>
          <Stat edge label="Available" value={summary.data ? formatMoney(summary.data.available) : '—'} hint="Can be withdrawn" />
          <Stat label="Network" value={chain} hint="BNB Smart Chain" />
          <Stat edge label="Asset" value="USDT" hint={usdt ? `Min ${usdt.minDeposit}` : 'BEP20'} />
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.pad}>
          <Step n="1" title="Asset">
            <AppText style={styles.stepBody}>Deposits are accepted in USDT.</AppText>
            <View style={styles.pick}>
              <View style={styles.coin}><AppText weight="extrabold" style={styles.coinText}>₮</AppText></View>
              <AppText weight="bold" style={styles.pickText}>USDT</AppText>
              <AppText weight="semibold" style={styles.pickSub}>Tether</AppText>
            </View>
          </Step>
          <Step n="2" title="Network">
            <AppText style={styles.stepBody}>Use only BNB Smart Chain. Transfers on other networks cannot be credited.</AppText>
            <View style={styles.pick}>
              <View style={styles.chain}><AppText weight="extrabold" style={styles.chainText}>BSC</AppText></View>
              <AppText weight="bold" style={styles.pickText}>{chain}</AppText>
              <AppText weight="semibold" style={styles.pickSub}>BNB Smart Chain</AppText>
            </View>
          </Step>
          <Step n="3" title="Copy your address or scan the QR code">
            <AppText style={styles.stepBody}>Your personal deposit address is shown below. It belongs to your account only.</AppText>
          </Step>
          <Step n="4" title="Send the transfer">
            <AppText style={styles.stepBody}>
              {usdt ? `Send at least ${usdt.minDeposit} USDT from your wallet or exchange.` : 'Send USDT from your wallet or exchange.'} Network fees are charged by the sending wallet.
            </AppText>
          </Step>
          <Step n="5" last title="Verify and track">
            <AppText style={styles.stepBody}>
              {isDemoMode
                ? 'In demo mode, Verify credits a sample deposit.'
                : 'After sending, tap Verify — or wait for the automatic check. Credited transfers appear in your deposit history.'}
            </AppText>
            <Button onPress={onVerify} loading={verifying} disabled={addressQ.loading || !address}>
              <RefreshCw size={15} color={colors.white} />
              <AppText weight="semibold" style={styles.btnLight}>Verify deposit</AppText>
            </Button>
            {!!verifyNote && <Alert tone={verifyNote.tone}>{verifyNote.text}</Alert>}
          </Step>
        </View>
      </View>

      <View style={styles.addrCard}>
        <View style={styles.glow} />
        <AppText weight="bold" style={styles.addrKicker}>Your deposit address</AppText>
        <QueryBody
          loading={addressQ.loading && !addressQ.data}
          error={addressQ.error}
          onRetry={addressQ.refetch}
          empty={!addressQ.data}
        >
          {addressQ.data && (
            <View style={styles.addrBody}>
              <View style={styles.qrFrame}>
                <QrMark value={addressQ.data.address} />
              </View>
              <AppText style={styles.qrHint}>Scan with your wallet app · USDT · {addressQ.data.chain || chain}</AppText>
              <AppText style={styles.addr}>{addressQ.data.address}</AppText>
              <Button block onPress={copyAddress}>
                {copied ? <Check size={16} color={colors.white} /> : <Copy size={16} color={colors.white} />}
                <AppText weight="semibold" style={styles.btnLight}>{copied ? 'Address copied' : 'Copy address'}</AppText>
              </Button>
            </View>
          )}
        </QueryBody>
        <View style={styles.warn}>
          <AlertTriangle size={16} color="#7a4a06" />
          <AppText style={styles.warnText}>
            Send only <AppText weight="bold" style={styles.warnText}>USDT</AppText> on <AppText weight="bold" style={styles.warnText}>{chain}</AppText> to this address. Other assets or networks may be lost permanently.
          </AppText>
        </View>
      </View>

      <AppText weight="bold" style={styles.section}>Deposit history</AppText>
      <View style={styles.card}>
        <QueryBody
          loading={depositsQ.loading && !depositsQ.data}
          error={depositsQ.error && !depositsQ.data ? depositsQ.error : null}
          onRetry={depositsQ.refetch}
          empty={!depositsQ.data}
        >
          {depositsQ.data && depositsQ.data.items.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><Landmark size={22} color={colors.royal} /></View>
              <AppText weight="bold" style={styles.emptyTitle}>No deposits yet</AppText>
              <AppText style={styles.emptyBody}>Credited BEP20 transfers appear here after Verify.</AppText>
            </View>
          ) : depositsQ.data ? (
            <DepositList data={depositsQ.data} onPage={setDepPage} />
          ) : null}
        </QueryBody>
      </View>
    </ScrollView>
  );
}

function DepositList({ data, onPage }: { data: DepositPage; onPage: (page: number) => void }) {
  return (
    <>
      {data.items.map(item => <DepositRow key={item.id} item={item} />)}
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={onPage} />
    </>
  );
}

function DepositRow({ item }: { item: Bep20Deposit }) {
  const hash = item.transactionHash;
  return (
    <View style={styles.entry}>
      <Row label="Date" value={formatDate(item.createdAt, true)} />
      <Row label="Asset" value={`${item.shortName || 'USDT'} · ${item.chain || 'BEP20'}`} />
      <Row label="Amount" value={formatMoney(item.amount)} strong />
      <View style={styles.field}>
        <AppText style={styles.fieldLabel}>Transaction hash</AppText>
        {hash ? (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`https://bscscan.com/tx/${hash}`)}>
            <AppText weight="semibold" style={styles.hash}>{shortHash(hash)}</AppText>
          </Pressable>
        ) : <AppText weight="semibold" style={styles.mutedValue}>—</AppText>}
      </View>
      <View style={styles.field}>
        <AppText style={styles.fieldLabel}>Status</AppText>
        <View style={styles.badge}><AppText weight="semibold" style={styles.badgeText}>Credited</AppText></View>
      </View>
    </View>
  );
}

function Step({ n, title, last, children }: { n: string; title: string; last?: boolean; children: ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepRing}><AppText weight="extrabold" style={styles.stepNum}>{n}</AppText></View>
      {!last && <View style={styles.stepLine} />}
      <AppText weight="bold" style={styles.stepTitle}>{title}</AppText>
      {children}
    </View>
  );
}

function QrMark({ value }: { value: string }) {
  const path = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const cell = 196 / count;
    let d = '';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) d += `M${col * cell} ${row * cell}h${cell}v${cell}h-${cell}z`;
      }
    }
    return d;
  }, [value]);
  return <Svg width={196} height={196}><Path d={path} fill="#102244" /></Svg>;
}

function Stat({ label, value, hint, edge }: { label: string; value: string; hint: string; edge?: boolean }) {
  return (
    <View style={edge ? styles.statEdge : styles.stat}>
      <AppText weight="semibold" style={styles.statLabel}>{label}</AppText>
      <AppText weight="extrabold" style={styles.statValue}>{value}</AppText>
      <AppText style={styles.statHint}>{hint}</AppText>
    </View>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.field}>
      <AppText style={styles.fieldLabel}>{label}</AppText>
      <AppText weight={strong ? 'bold' : 'semibold'} style={styles.fieldValue}>{value}</AppText>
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
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 10, overflow: 'hidden' },
  heroCopy: { paddingRight: 108, gap: 8 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  btnInk: { color: colors.ink, fontSize: 14 },
  btnLight: { color: colors.white, fontSize: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: '#eef1f6', paddingTop: 8, marginTop: 4 },
  stat: { width: '50%', paddingTop: 10, paddingLeft: 16, paddingRight: 2, paddingBottom: 8, gap: 2 },
  statEdge: { width: '50%', paddingTop: 10, paddingRight: 16, paddingBottom: 8, gap: 2, borderRightWidth: 1, borderRightColor: '#eef1f6' },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  statHint: { color: colors.subtle, fontSize: 11 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  pad: { padding: 16, paddingBottom: 4 },
  step: { paddingLeft: 56, paddingBottom: 26, position: 'relative' },
  stepRing: { position: 'absolute', left: 0, top: 0, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff' },
  stepNum: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', textAlign: 'center', lineHeight: 34, color: colors.white, fontSize: 13, backgroundColor: colors.navy },
  stepLine: { position: 'absolute', left: 21, top: 46, bottom: 6, width: 2, backgroundColor: '#d5e0f3' },
  stepTitle: { color: colors.ink, fontSize: 16, marginTop: 4, marginBottom: 6 },
  stepBody: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  pick: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 2, borderColor: colors.royal, backgroundColor: '#f5f9ff' },
  pickText: { color: colors.ink, fontSize: 15 },
  pickSub: { color: colors.muted, fontSize: 13 },
  coin: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#26a17b' },
  coinText: { color: colors.white, fontSize: 13 },
  chain: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3ba2f' },
  chainText: { color: '#1a1a1a', fontSize: 9 },
  addrCard: { overflow: 'hidden', borderRadius: 26, padding: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  glow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -70, top: -110, backgroundColor: 'rgba(115,201,255,0.22)' },
  addrKicker: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  addrBody: { alignItems: 'center', marginTop: 16, alignSelf: 'stretch' },
  qrFrame: { padding: 14, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  qrHint: { color: colors.muted, fontSize: 13, marginTop: 12, textAlign: 'center' },
  addr: { marginTop: 14, marginBottom: 12, padding: 12, borderRadius: 14, backgroundColor: '#f7f9fc', borderWidth: 1, borderColor: colors.border, color: colors.ink, fontSize: 13, textAlign: 'center' },
  warn: { flexDirection: 'row', gap: 10, marginTop: 14, padding: 12, borderRadius: 14, backgroundColor: '#fff8eb', borderWidth: 1, borderColor: '#fde4b0' },
  warnText: { flex: 1, color: '#7a4a06', fontSize: 13, lineHeight: 19 },
  section: { color: colors.ink, fontSize: 18, marginTop: 6 },
  entry: { paddingHorizontal: 16, paddingVertical: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.border },
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fieldLabel: { color: colors.muted, fontSize: 13 },
  fieldValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  mutedValue: { color: colors.subtle, fontSize: 13 },
  hash: { color: colors.royal, fontSize: 13 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.successSoft },
  badgeText: { color: colors.success, fontSize: 12 },
  empty: { alignItems: 'center', padding: 24, gap: 8 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff' },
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
});
