import { type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AlertCircle, ArrowDownToLine, ArrowLeftRight, ArrowRight, ArrowUpFromLine, Lock, ReceiptText, RefreshCw, Wallet,
} from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Amount, EyeToggle, PrivacyProvider, usePrivacy } from '../../components/portal';
import { AppText } from '../../components/ui/AppText';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate } from '../../lib/format';
import { formatMoney, type Money } from '../../lib/money';
import { useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { LedgerPage } from '../../services/member';
import { colors } from '../../theme/colors';

type Q<T> = { data?: T; error: { message?: string } | null; loading: boolean; refetch: () => Promise<void> };

function BtnFace({ icon, label, color }: { icon: ReactNode; label: string; color: string }) {
  return (
    <>
      {icon}
      <AppText weight="semibold" style={color === colors.white ? styles.btnLight : styles.btnDark}>{label}</AppText>
    </>
  );
}

function Bones({ rows = 4 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Loading" style={styles.bones}>
      {Array.from({ length: rows }, (_, i) => {
        const bar = { width: `${90 - i * 8}%` as const };
        return <View key={i} style={[styles.bone, bar]} />;
      })}
    </View>
  );
}

function ErrorState({ error, onRetry, title = 'Could not load this section' }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <View accessibilityRole="alert" style={styles.state}>
      <View style={[styles.stateIcon, styles.stateIconDanger]}>
        <AlertCircle size={22} color={colors.danger} />
      </View>
      <AppText weight="bold" style={styles.stateTitle}>{title}</AppText>
      <AppText style={styles.stateBody}>{errorMessage(error)}</AppText>
      {onRetry && (
        <Button variant="secondary" onPress={onRetry}>
          <RefreshCw size={14} color={colors.ink} />
          <AppText weight="semibold" style={styles.btnDark}>Try again</AppText>
        </Button>
      )}
    </View>
  );
}

function WalletBody() {
  const { hidden } = usePrivacy();
  const { go } = useMemberNav();
  const summary = useQuery(['wallet', 'summary'], () => api.wallet.summary());
  const ledger = useQuery(['wallet', 'ledger', 1], () => api.wallet.ledger({ page: 1 }));
  const s = summary.data;
  const show = (value?: Money | null) => (!value ? '—' : hidden ? '••••••' : formatMoney(value));

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View accessibilityLabel="My Wallet" style={styles.hero}>
        <PageHeroDecor />
        <View style={styles.heroCopy}>
          <View style={styles.kickerRow}>
            <Wallet size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kicker}>My portfolio</AppText>
          </View>
          <View style={styles.titleRow}>
            <AppText weight="bold" style={styles.heroTitle}>My </AppText>
            <GradientSerif text="Wallet" size={34} />
          </View>
          <AppText style={styles.heroDesc}>Where your funds are held, and what each balance can be used for.</AppText>
        </View>
        <View style={styles.heroActions}>
          <EyeToggle />
          <Button variant="secondary" onPress={() => go('/app/deposit')}>
            <BtnFace icon={<ArrowDownToLine size={16} color={colors.ink} />} label="Deposit" color={colors.ink} />
          </Button>
          <Button variant="secondary" onPress={() => go('/app/transfer')}>
            <BtnFace icon={<ArrowLeftRight size={16} color={colors.ink} />} label="Transfer" color={colors.ink} />
          </Button>
          <Button onPress={() => go('/app/withdrawals/new')}>
            <BtnFace icon={<ArrowUpFromLine size={16} color={colors.white} />} label="Withdraw" color={colors.white} />
          </Button>
        </View>
        <View style={styles.stats}>
          <Stat label="Available balance" value={show(s && s.available)} hint="Can be withdrawn" />
          <Stat label="Reserved balance" value={show(s && s.reserved)} hint="Held for pending withdrawals" />
          <Stat label="Total" value={show(s && s.total)} hint="Available + reserved" />
        </View>
      </View>

      {summary.error && !s && (
        <View style={styles.card}>
          <ErrorState error={summary.error} onRetry={summary.refetch} title="Balances are unavailable right now" />
        </View>
      )}

      <View style={styles.mainCard}>
        <View style={styles.accHead}>
          <View style={styles.accIcon}>
            <Svg width={42} height={42}>
              <Defs>
                <LinearGradient id="wl-main" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#102244" />
                  <Stop offset="0.6" stopColor="#1854C7" />
                  <Stop offset="1" stopColor="#73C9FF" />
                </LinearGradient>
              </Defs>
              <Rect width={42} height={42} rx={14} fill="url(#wl-main)" />
            </Svg>
            <View style={styles.accIconGlyph}><Wallet size={18} color={colors.white} /></View>
          </View>
          <View style={styles.flex}>
            <AppText weight="bold" style={styles.accName}>Main wallet</AppText>
            <AppText style={styles.accMeta}>USD · available funds</AppText>
          </View>
          <View style={styles.activeBadge}>
            <AppText weight="semibold" style={styles.activeText}>Active</AppText>
          </View>
        </View>
        <View style={styles.accBal}>
          {s ? <Amount value={s.available} weight="extrabold" style={styles.accBalText} /> : <View style={[styles.bone, styles.boneBal]} />}
        </View>
        <View style={styles.uses}>
          <AppText weight="semibold" style={styles.use}>Withdraw</AppText>
          <AppText weight="semibold" style={styles.use}>Invest in a package</AppText>
          <AppText weight="semibold" style={styles.use}>Receives deposits & rewards</AppText>
        </View>
        <View style={styles.accActions}>
          <Button variant="secondary" onPress={() => go('/app/deposit')}>
            <BtnFace icon={<ArrowDownToLine size={15} color={colors.ink} />} label="Deposit" color={colors.ink} />
          </Button>
          <Button variant="secondary" onPress={() => go('/app/transfer')}>
            <BtnFace icon={<ArrowLeftRight size={15} color={colors.ink} />} label="Transfer" color={colors.ink} />
          </Button>
          <Button variant="secondary" onPress={() => go('/app/withdrawals/new')}>
            <BtnFace icon={<ArrowUpFromLine size={15} color={colors.ink} />} label="Withdraw" color={colors.ink} />
          </Button>
          <Button variant="ghost" onPress={() => go('/app/investments/new')}>
            <AppText weight="semibold" style={styles.btnDark}>Invest</AppText>
            <ArrowRight size={15} color={colors.ink} />
          </Button>
        </View>
      </View>

      <View style={styles.cardPad}>
        <View style={styles.accHead}>
          <View style={styles.lockIcon}><Lock size={18} color={colors.warning} /></View>
          <View style={styles.flex}>
            <AppText weight="bold" style={styles.accName}>Reserved funds</AppText>
            <AppText style={styles.accMeta}>Locked · not spendable</AppText>
          </View>
        </View>
        <View style={styles.accBalSm}>
          {s ? <Amount value={s.reserved} weight="extrabold" style={styles.accBalSmText} /> : <AppText weight="bold" style={styles.accBalSmText}>—</AppText>}
        </View>
        <AppText style={styles.reservedNote}>Amounts requested for withdrawal are held here until processed. Cancelled or rejected requests return to your main wallet.</AppText>
        <Pressable style={styles.more} onPress={() => go('/app/withdrawals')}>
          <AppText weight="semibold" style={styles.link}>View withdrawals</AppText>
          <ArrowRight size={15} color={colors.royal} />
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <AppText weight="bold" style={styles.h3}>Recent transactions</AppText>
          <Pressable onPress={() => go('/app/transactions')} hitSlop={8}>
            <AppText weight="semibold" style={styles.link}>View all</AppText>
          </Pressable>
        </View>
        <Ledger query={ledger} />
      </View>
    </ScrollView>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={styles.statLabel}>{label}</AppText>
      <AppText weight="bold" style={styles.statValue}>{value}</AppText>
      <AppText style={styles.statLabel}>{hint}</AppText>
    </View>
  );
}

function Ledger({ query }: { query: Q<LedgerPage> }) {
  if (query.loading) return <Bones />;
  if (query.error && !query.data) return <ErrorState error={query.error} onRetry={query.refetch} />;
  const items = query.data?.items ?? [];
  if (items.length === 0) {
    return (
      <View style={styles.state}>
        <View style={styles.stateIcon}><ReceiptText size={22} color={colors.royal} /></View>
        <AppText weight="bold" style={styles.stateTitle}>No transactions yet</AppText>
        <AppText style={styles.stateBody}>Deposits, rewards and withdrawal holds will appear here.</AppText>
      </View>
    );
  }
  return (
    <View style={styles.txList}>
      {items.slice(0, 7).map(entry => (
        <View key={entry.id} style={styles.txRow}>
          <CategoryIcon category={entry.category} box={38} size={16} />
          <View style={styles.flex}>
            <AppText weight="semibold" numberOfLines={1} style={styles.txTitle}>{entry.description}</AppText>
            <AppText style={styles.txDate}>{formatDate(entry.date, true)}</AppText>
          </View>
          <View style={styles.txAmt}>
            <Amount value={entry.amount} signed />
            <View style={styles.txBal}>
              <AppText style={styles.txBalLabel}>Bal. </AppText>
              <Amount value={entry.balanceAfter} weight="medium" style={styles.txBalAmt} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export function WalletScreen() {
  return (
    <PrivacyProvider>
      <WalletBody />
    </PrivacyProvider>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, gap: 18, paddingBottom: 28 },
  flex: { flex: 1, minWidth: 0 },
  hero: {
    padding: 20,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  heroCopy: { paddingRight: 108 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kicker: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 12 },
  heroTitle: { fontSize: 32, letterSpacing: -1, color: colors.ink },
  heroDesc: { marginTop: 6, color: colors.muted, fontSize: 15, lineHeight: 22 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 16 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 18, borderTopWidth: 1, borderTopColor: '#eef1f6' },
  stat: { width: '50%', paddingTop: 14, paddingRight: 12, paddingBottom: 4 },
  statLabel: { color: colors.subtle, fontSize: 12, lineHeight: 16 },
  statValue: { color: colors.ink, fontSize: 20, letterSpacing: -0.4, marginVertical: 3 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardPad: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 20 },
  mainCard: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 20, overflow: 'hidden' },
  accHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  accIcon: { width: 42, height: 42, borderRadius: 14, overflow: 'hidden' },
  accIconGlyph: { position: 'absolute', width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  accName: { color: colors.ink, fontSize: 16 },
  accMeta: { color: colors.subtle, fontSize: 12, marginTop: 1 },
  activeBadge: { marginLeft: 'auto', backgroundColor: colors.successSoft, borderWidth: 1, borderColor: '#c6f2d6', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  activeText: { color: colors.success, fontSize: 12 },
  accBal: { marginTop: 16, marginBottom: 8 },
  accBalText: { fontSize: 34, letterSpacing: -1.2, color: colors.ink },
  accBalSm: { marginTop: 14, marginBottom: 8 },
  accBalSmText: { fontSize: 26, letterSpacing: -0.8, color: colors.ink },
  uses: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  use: { color: colors.royal, backgroundColor: '#eef4ff', borderWidth: 1, borderColor: '#dbe7ff', borderRadius: 999, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 4, fontSize: 12 },
  accActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  lockIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7e8', borderWidth: 1, borderColor: '#fde7b8' },
  reservedNote: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  link: { color: colors.royal, fontSize: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 },
  h3: { fontSize: 17, letterSpacing: -0.3, color: colors.ink },
  txList: { paddingHorizontal: 8, paddingBottom: 8 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14 },
  txTitle: { color: colors.ink, fontSize: 14 },
  txDate: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  txAmt: { alignItems: 'flex-end' },
  txBal: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  txBalLabel: { color: colors.subtle, fontSize: 12 },
  txBalAmt: { color: colors.subtle, fontSize: 12 },
  btnLight: { color: colors.white, fontSize: 14.5 },
  btnDark: { color: colors.ink, fontSize: 14.5 },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
  stateIconDanger: { backgroundColor: colors.dangerSoft },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
  boneBal: { width: 180, height: 38 },
});
