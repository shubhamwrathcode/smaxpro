import { useId, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertCircle, Briefcase, CalendarDays, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Amount, PrivacyProvider } from '../../components/portal';
import { AppText } from '../../components/ui/AppText';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate, titleCase } from '../../lib/format';
import { formatMoney } from '../../lib/money';
import { formatMultiple, packageDays, packageMultiplier } from '../../lib/roi';
import { useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { EarningCycle, InvestmentItem } from '../../services/member';
import { colors } from '../../theme/colors';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'pending_payment', label: 'Awaiting payment' },
  { key: 'pending_activation', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
];

const STRIP: Record<string, [string, string]> = {
  active: ['#1854C7', '#73C9FF'],
  pending_payment: ['#f59e0b', '#fbbf24'],
  pending_activation: ['#102244', '#1854C7'],
  rejected: ['#e11d48', '#fb7185'],
  completed: ['#94a3b8', '#cbd5e1'],
};

const STAGE: Record<string, number> = {
  pending_payment: 0,
  pending_activation: 1,
  active: 3,
  completed: 4,
  rejected: 1,
};

const STEPS = ['Created', 'Paid', 'Verified', 'Active', 'Done'];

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

function Strip({ stops }: { stops: [string, string] }) {
  const gradId = `strip-${useId().replace(/:/g, '')}`;
  const [width, setWidth] = useState(0);
  return (
    <View
      style={styles.strip}
      onLayout={event => {
        const next = event.nativeEvent.layout.width;
        setWidth(current => (current === next ? current : next));
      }}>
      {width > 0 && (
        <Svg width={width} height={3}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2={width} y2="0" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={stops[0]} />
              <Stop offset="1" stopColor={stops[1]} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={3} rx={2} fill={`url(#${gradId})`} />
        </Svg>
      )}
    </View>
  );
}

function Lifecycle({ status }: { status: string }) {
  const at = STAGE[status] ?? 0;
  const fail = status === 'rejected';
  return (
    <View accessibilityLabel={`Lifecycle: ${status.replace(/_/g, ' ')}`}>
      <View style={styles.life}>
        {STEPS.map((step, index) => {
          const lineOn = index <= at && !fail;
          const dotOn = !fail && index <= at;
          const dotFail = fail && index === at + 1;
          return (
            <View key={step} style={index > 0 ? styles.lifeSlot : undefined}>
              {index > 0 && <View style={[styles.lifeLine, lineOn && styles.lifeLineOn]} />}
              <View style={[styles.lifeDot, dotOn && styles.lifeDotOn, dotFail && styles.lifeDotFail]} />
            </View>
          );
        })}
      </View>
      <View style={styles.lifeLabels}>
        {STEPS.map(step => (
          <AppText key={step} weight="semibold" style={styles.lifeLabel}>{step}</AppText>
        ))}
      </View>
    </View>
  );
}

function PackageCard({ item, cycle, onPress }: { item: InvestmentItem; cycle?: EarningCycle | null; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.packageName || 'Package'} ${item.id}, ${formatMoney(item.amount)}, ${item.status.replace(/_/g, ' ')}`}
      onPress={onPress}
      style={styles.card}>
      <Strip stops={STRIP[item.status] || ['#102244', '#1854C7']} />
      <View style={styles.cardTop}>
        <AppText numberOfLines={1} style={styles.cardId}>{item.packageName || 'Package'} · {item.investmentId || item.id}</AppText>
        <StatusBadge status={item.status} />
      </View>
      <View style={styles.range}>
        <Amount value={item.amount} weight="extrabold" style={styles.rangeAmt} />
      </View>
      <View style={styles.rate}>
        <AppText serif style={styles.rateNum}>{formatMultiple(packageMultiplier(item))}</AppText>
        <AppText weight="semibold" style={styles.rateNote}>
          {packageDays(item) != null ? `${packageDays(item)} weekdays` : 'Weekdays'}{'\n'}
          {item?.regularDailyRoi ? `${formatMoney(item.regularDailyRoi)} / weekday` : 'Mon–Fri'}
        </AppText>
      </View>
      <Lifecycle status={item.status} />
      <View style={styles.kv}>
        <Kv label="Package ROI credited" value={item?.totalRoiCredited ? formatMoney(item.totalRoiCredited) : '$0.00'} />
        <Kv label="Package ROI remaining" value={item?.remainingReturn ? formatMoney(item.remainingReturn) : '—'} />
        <Kv label="4X cap this cycle" value={cycle ? formatMoney(cycle?.overallCap) : '—'} />
        <Kv label="Counted toward 4X" value={cycle ? formatMoney(cycle?.eligibleIncome) : '—'} />
        <Kv
          label="Activated"
          value={item.activatedAt ? formatDate(item.activatedAt) : 'Not yet'}
          icon={<CalendarDays size={13} color={colors.ink} />}
        />
      </View>
    </Pressable>
  );
}

function Kv({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <View style={styles.kvRow}>
      <AppText style={styles.kvLabel}>{label}</AppText>
      <View style={styles.kvValueRow}>
        {icon}
        <AppText weight="semibold" style={styles.kvValue}>{value}</AppText>
      </View>
    </View>
  );
}

function InvestmentsBody() {
  const { go } = useMemberNav();
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const q = useQuery(['investments', status, page], () => api.investments.list({ status, page }));
  const sum = useQuery(['dashboard'], () => api.dashboard.summary());
  const s = sum.data;
  const cycle = s?.earningCycle;

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <PageHeroDecor />
        <View style={styles.heroCopy}>
          <View style={styles.kickerRow}>
            <Briefcase size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kicker}>My portfolio</AppText>
          </View>
          <View style={styles.titleRow}>
            <AppText weight="bold" style={styles.heroTitle}>My </AppText>
            <GradientSerif text="Packages" size={34} />
          </View>
          <AppText style={styles.heroDesc}>Package ROI target is the amount times the multiplier. This cycle you can receive up to 4 times the cycle investment. ROI, 5% direct referral income, and level income all count toward that 4X amount.</AppText>
        </View>
        <View style={styles.heroActions}>
          <Button onPress={() => go('/app/investments/new')}>
            <Plus size={16} color={colors.white} />
            <AppText weight="semibold" style={styles.btnLight}>New package</AppText>
          </Button>
        </View>
        <View style={styles.stats}>
          <Stat label="Cycle investment" value={cycle ? formatMoney(cycle?.investmentAmount) : (s ? formatMoney(s?.activeInvestment) : '—')} />
          <Stat label="You can receive up to" value={cycle ? formatMoney(cycle?.overallCap) : '—'} hint={cycle ? `${cycle?.capMultiple}X of cycle investment` : '4X starts with the first purchase'} />
          <Stat label="Counted toward 4X" value={cycle ? formatMoney(cycle?.eligibleIncome) : '—'} hint="ROI, direct, level, rank, matching" />
          <Stat label="Still available" value={cycle ? formatMoney(cycle?.remainingPayable) : '—'} />
        </View>
      </View>

      <View accessibilityLabel="Filter by status" style={styles.chips}>
        {FILTERS.map(option => {
          const on = status === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => { setStatus(option.key); setPage(1); }}
              style={[styles.chip, on && styles.chipOn]}>
              <AppText weight="semibold" style={on ? styles.chipLabelOn : styles.chipLabel}>{option.label}</AppText>
            </Pressable>
          );
        })}
      </View>

      {q.loading ? <Bones /> : q.error && !q.data ? (
        <View style={styles.panel}>
          <ErrorState error={q.error} onRetry={q.refetch} />
        </View>
      ) : !q.data || q.data.items.length === 0 ? (
        <View style={styles.panel}>
          <View style={styles.state}>
            <View style={styles.stateIcon}><Briefcase size={22} color={colors.royal} /></View>
            <AppText weight="bold" style={styles.stateTitle}>{status === 'all' ? 'No packages yet' : 'No packages with this status'}</AppText>
            <AppText style={styles.stateBody}>{status === 'all' ? 'Choose an amount to see which package it matches.' : 'Try another status.'}</AppText>
            {status === 'all' && (
              <Button onPress={() => go('/app/investments/new')}>Explore packages</Button>
            )}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {q.data.items.map(item => (
              <PackageCard key={item.id} item={item} cycle={cycle} onPress={() => go(`/app/investments/${item.id}`)} />
            ))}
          </View>
          <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onChange={setPage} />
        </>
      )}
    </ScrollView>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={styles.statLabel}>{label}</AppText>
      <AppText weight="bold" style={styles.statValue}>{value}</AppText>
      {hint ? <AppText style={styles.statLabel}>{hint}</AppText> : null}
    </View>
  );
}

function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / (pageSize || 1)));
  if (pages <= 1) return null;
  return (
    <View accessibilityLabel="Pagination" style={styles.pager}>
      <AppText style={styles.pagerMeta}>Page {page} of {pages} · {total} items</AppText>
      <View style={styles.pagerBtns}>
        <Button variant="secondary" disabled={page <= 1} onPress={() => onChange(page - 1)}>
          <ChevronLeft size={16} color={colors.ink} />
        </Button>
        <Button variant="secondary" disabled={page >= pages} onPress={() => onChange(page + 1)}>
          <ChevronRight size={16} color={colors.ink} />
        </Button>
      </View>
    </View>
  );
}

function Bones() {
  return (
    <View accessibilityLabel="Loading" style={styles.bones}>
      <View style={[styles.bone, styles.boneCard]} />
      <View style={[styles.bone, styles.boneCard]} />
    </View>
  );
}

function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <View accessibilityRole="alert" style={styles.state}>
      <View style={[styles.stateIcon, styles.stateIconDanger]}>
        <AlertCircle size={22} color={colors.danger} />
      </View>
      <AppText weight="bold" style={styles.stateTitle}>Could not load this section</AppText>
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

export function InvestmentsScreen() {
  return (
    <PrivacyProvider>
      <InvestmentsBody />
    </PrivacyProvider>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, gap: 16, paddingBottom: 28 },
  hero: { padding: 20, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  heroCopy: { paddingRight: 108 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kicker: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 12 },
  heroTitle: { fontSize: 32, letterSpacing: -1, color: colors.ink },
  heroDesc: { marginTop: 6, color: colors.muted, fontSize: 15, lineHeight: 22 },
  heroActions: { flexDirection: 'row', marginTop: 16 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 18, borderTopWidth: 1, borderTopColor: '#eef1f6' },
  stat: { width: '50%', paddingTop: 14, paddingRight: 12, paddingBottom: 4 },
  statLabel: { color: colors.subtle, fontSize: 12, lineHeight: 16 },
  statValue: { color: colors.ink, fontSize: 18, letterSpacing: -0.3, marginVertical: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#d9dfea', backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  chipOn: { backgroundColor: '#102244', borderColor: '#102244' },
  chipLabel: { color: colors.text, fontSize: 13 },
  chipLabelOn: { color: colors.white, fontSize: 13 },
  grid: { gap: 16 },
  card: { backgroundColor: colors.white, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 20, paddingTop: 22, overflow: 'hidden' },
  strip: { position: 'absolute', left: 20, right: 20, top: 0, height: 3 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardId: { flex: 1, color: colors.muted, fontSize: 12 },
  range: { marginTop: 14 },
  rangeAmt: { fontSize: 24, letterSpacing: -0.6, color: colors.ink },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, marginBottom: 4 },
  rateNum: { fontSize: 36, lineHeight: 38, color: colors.royal },
  rateNote: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 16 },
  life: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  lifeSlot: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  lifeLine: { flex: 1, height: 4, backgroundColor: '#e6ecf5' },
  lifeLineOn: { backgroundColor: colors.royal },
  lifeDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#e6ecf5', borderWidth: 2, borderColor: colors.white },
  lifeDotOn: { backgroundColor: colors.royal, borderColor: colors.royal },
  lifeDotFail: { backgroundColor: '#e11d48', borderColor: '#e11d48' },
  lifeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  lifeLabel: { color: colors.subtle, fontSize: 9, letterSpacing: 0.4, textTransform: 'uppercase' },
  kv: { marginTop: 14, gap: 8 },
  kvRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  kvLabel: { color: colors.muted, fontSize: 14 },
  kvValueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kvValue: { color: colors.ink, fontSize: 14 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12 },
  pagerMeta: { flex: 1, color: colors.muted, fontSize: 13 },
  pagerBtns: { flexDirection: 'row', gap: 6 },
  panel: { backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
  stateIconDanger: { backgroundColor: colors.dangerSoft },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  btnLight: { color: colors.white, fontSize: 14.5 },
  btnDark: { color: colors.ink, fontSize: 14.5 },
  bones: { gap: 16 },
  bone: { borderRadius: 24, backgroundColor: '#eef1f6' },
  boneCard: { height: 220 },
});
