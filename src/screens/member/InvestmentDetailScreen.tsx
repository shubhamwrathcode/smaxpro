import { useId, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertCircle, Check, ChevronLeft, PiggyBank, RefreshCw, X } from 'lucide-react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { formatDate, titleCase } from '../../lib/format';
import { formatMoney, toCents } from '../../lib/money';
import { formatMultiple, packageDays, packageMultiplier } from '../../lib/roi';
import { useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { InvestmentDetail } from '../../services/member';
import { colors } from '../../theme/colors';

const STEPS = [
  { key: 'c', label: 'Created' },
  { key: 'p', label: 'Payment submitted' },
  { key: 'v', label: 'Verified' },
  { key: 'a', label: 'Active' },
  { key: 'd', label: 'Completed' },
];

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

function roiProgress(inv: InvestmentDetail) {
  if (!inv.targetReturn) return 0;
  const target = toCents(inv.targetReturn.amount);
  if (!target) return 0;
  return Math.min(100, Math.round((toCents(inv.totalRoiCredited?.amount || '0') / target) * 1000) / 10);
}

function stepIndex(status: string) {
  if (status === 'pending_payment') return 0;
  if (status === 'pending_activation' || status === 'rejected') return 1;
  if (status === 'completed') return 4;
  return 3;
}

export function InvestmentDetailScreen({ id }: { id: string }) {
  const { go } = useMemberNav();
  const q = useQuery(['investments', 'detail', id], () => api.investments.get(id));
  const dash = useQuery(['dashboard'], () => api.dashboard.summary());
  const cycle = dash.data?.earningCycle;
  const missing = (q.error as { status?: number } | null)?.status === 404;

  if (q.loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.royal} />
        <AppText style={styles.loadingText}>Loading…</AppText>
      </View>
    );
  }

  if (q.error || !q.data) {
    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <Hero eyebrow="Investment" title="Not found" onBack={() => go('/app/investments')} />
        <View style={styles.card}>
          <View style={styles.stateIcon}><AlertCircle size={22} color={colors.danger} /></View>
          <AppText weight="bold" style={styles.stateTitle}>{missing ? 'Investment not found' : 'Could not load this section'}</AppText>
          <AppText style={styles.stateBody}>{errorMessage(q.error)}</AppText>
          {!missing && (
            <Button variant="secondary" onPress={q.refetch}>
              <RefreshCw size={14} color={colors.ink} />
              <AppText weight="semibold" style={styles.btnInk}>Try again</AppText>
            </Button>
          )}
        </View>
      </ScrollView>
    );
  }

  const inv = q.data;
  const days = packageDays(inv);
  const progress = roiProgress(inv);
  const multiple = formatMultiple(packageMultiplier(inv));
  const events = [...(inv.timeline || [])].reverse();

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Hero
        eyebrow={inv.packageName || 'Investment'}
        title={formatMoney(inv.amount)}
        description={`ID ${inv?.investmentId || inv?.id} · ${multiple} over ${days != null ? `${days} weekdays` : 'weekdays'} · Monday–Friday. This cycle you can receive up to ${cycle ? formatMoney(cycle?.overallCap) : '4 times the cycle investment'}.`}
        badge={inv?.status}
        onBack={() => go('/app/investments')}
        stats={[
          { label: 'Package ROI target', value: inv?.targetReturn ? formatMoney(inv.targetReturn) : '—' },
          { label: 'Daily credit', value: inv?.regularDailyRoi ? formatMoney(inv.regularDailyRoi) : '—' },
          { label: 'You can receive up to', value: cycle ? formatMoney(cycle?.overallCap) : '—' },
          { label: 'Counted toward 4X', value: cycle ? formatMoney(cycle?.eligibleIncome) : '—' },
        ]}
      />

      <View style={styles.card}>
        <StatusStepper steps={STEPS} current={stepIndex(inv.status)} failed={inv.status === 'rejected' ? 'Rejected' : undefined} />
      </View>

      {inv.status === 'pending_payment' && <Alert tone="warning" title="Awaiting payment">This legacy order still needs a payment submission.</Alert>}
      {inv.status === 'pending_activation' && <Alert tone="info" title="Pending activation">Your payment was submitted and is being verified.</Alert>}
      {inv.paymentMethod === 'wallet' && inv.status === 'active' && <Alert tone="success" title="Paid from wallet">This package was purchased with your available balance and is already active.</Alert>}
      {inv.termsStatus === 'review' && <Alert tone="warning" title="Terms under review">{inv.termsNote || 'Original terms could not be verified. ROI is paused until resolved.'}</Alert>}
      {inv?.status === 'active' && !!inv?.roiEligibleAt && (
        <Alert tone="info" title="Weekday ROI">
          Credits run Monday through Friday. The first credit is {inv?.firstRoiDate || 'the next weekday midnight after activation'}. Each weekday pays {inv?.regularDailyRoi ? formatMoney(inv.regularDailyRoi) : '—'}. The last weekday can be smaller. Saturday and Sunday get nothing.
        </Alert>
      )}
      {inv?.status === 'completed' && (
        <Alert tone="success" title="ROI target reached">
          This package finished its {multiple} target{inv?.roiCompletedAt ? ` on ${formatDate(inv.roiCompletedAt, true)}` : ''}. Direct 5% and level income can still count toward the 4X cap until that cap is reached.
        </Alert>
      )}

      <View style={styles.card}>
        <AppText weight="extrabold" style={styles.cardTitle}>Details</AppText>
        <Field label="Investment ID" value={inv.investmentId || inv.id} />
        <Field label="Package" value={inv.packageName || '—'} />
        <Field label="Principal" value={formatMoney(inv.amount)} />
        <Field label="Multiple" value={multiple} />
        <Field label="Weekdays" value={days != null ? `${days} · Monday–Friday` : '—'} />
        <Field label="Weekday credit" value={inv?.regularDailyRoi ? formatMoney(inv.regularDailyRoi) : '—'} />
        <Field label="First credit" value={inv?.firstRoiDate || '—'} />
        <Field label="Package ROI target" value={inv?.targetReturn ? formatMoney(inv.targetReturn) : '—'} />
        <Field label="Package ROI credited" value={formatMoney(inv?.totalRoiCredited || { amount: '0.00', currency: 'USD' })} />
        <Field label="Package ROI remaining" value={inv?.remainingReturn ? formatMoney(inv.remainingReturn) : '—'} />
        <Field label="4X cap this cycle" value={cycle ? formatMoney(cycle?.overallCap) : '—'} />
        <Field label="Counted toward 4X" value={cycle ? formatMoney(cycle?.eligibleIncome) : '—'} />
        <Field label="Still available in 4X" value={cycle ? formatMoney(cycle?.remainingPayable) : '—'} />
        <View style={styles.field}>
          <AppText style={styles.fieldLabel}>Terms</AppText>
          <AppText weight="semibold" style={styles.fieldValue}>{inv.termsStatus || 'locked'}</AppText>
          {!!inv.termsNote && <AppText style={styles.fieldNote}>{inv.termsNote}</AppText>}
        </View>
        <Field label="Last ROI credit" value={inv.lastRoiAt ? formatDate(inv.lastRoiAt, true) : '—'} />
        <View style={styles.field}>
          <AppText style={styles.fieldLabel}>Status</AppText>
          <StatusBadge status={inv.status} />
        </View>
        <View style={styles.field}>
          <AppText style={styles.fieldLabel}>Payment status</AppText>
          <StatusBadge status={inv.paymentStatus || ''} />
        </View>
        <Field label="Payment reference" value={inv.paymentReference || '—'} />
        <Field label="Created" value={formatDate(inv.createdAt, true)} />
        <Field label="Activated" value={inv.activatedAt ? formatDate(inv.activatedAt, true) : 'Not yet activated'} />
        {!!inv.targetReturn && (
          <View style={styles.progressBlock}>
            <View style={styles.progressHead}>
              <AppText style={styles.fieldLabel}>ROI progress</AppText>
              <AppText weight="bold" style={styles.progressPct}>{progress}%</AppText>
            </View>
            <RoiBar value={progress} />
          </View>
        )}
      </View>

      <View style={styles.card}>
        <AppText weight="extrabold" style={styles.cardTitle}>Activity timeline</AppText>
        {events.map((event, index) => (
          <View key={event.at + event.label} style={styles.timeItem}>
            {index < events.length - 1 && <View style={styles.timeLine} />}
            <View style={styles.timeDot} />
            <View style={styles.timeCopy}>
              <AppText weight="bold" style={styles.timeTitle}>{event.label}</AppText>
              <AppText style={styles.timeWhen}>{formatDate(event.at, true)}</AppText>
              {!!event.detail && <AppText style={styles.timeDetail}>{event.detail}</AppText>}
            </View>
          </View>
        ))}
      </View>

      <Button variant="secondary" onPress={() => go('/app/investments/new')}>Buy another package</Button>
    </ScrollView>
  );
}

function Hero({ eyebrow, title, description, badge, stats, onBack }: {
  eyebrow: string;
  title: string;
  description?: string;
  badge?: string;
  stats?: { label: string; value: string }[];
  onBack: () => void;
}) {
  return (
    <View style={styles.hero}>
      <PageHeroDecor />
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
        <ChevronLeft size={16} color={colors.royal} />
        <AppText weight="bold" style={styles.backText}>Investments</AppText>
      </Pressable>
      <View style={styles.heroRow}>
        <View style={[styles.flex, styles.heroCopy]}>
          <View style={styles.kicker}>
            <View style={styles.kickerBar} />
            <PiggyBank size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kickerText}>{eyebrow}</AppText>
          </View>
          <AppText weight="extrabold" style={styles.heroTitle}>{title}</AppText>
          {!!description && <AppText style={styles.heroDesc}>{description}</AppText>}
        </View>
        {!!badge && <StatusBadge status={badge} />}
      </View>
      {!!stats && (
        <View style={styles.stats}>
          {stats.map(item => (
            <View key={item.label} style={styles.stat}>
              <AppText style={styles.statLabel}>{item.label}</AppText>
              <AppText weight="extrabold" style={styles.statValue}>{item.value}</AppText>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone = BADGE[STATUS_TONES[status] || 'gray'];
  const box = { backgroundColor: tone.bg, borderColor: tone.border };
  const label = { color: tone.fg };
  return (
    <View style={[styles.badge, box]}>
      <AppText weight="semibold" style={[styles.badgeText, label]}>{titleCase(status) || '—'}</AppText>
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <AppText style={styles.fieldLabel}>{label}</AppText>
      <AppText weight="semibold" style={styles.fieldValue}>{value}</AppText>
    </View>
  );
}

function StatusStepper({ steps, current, failed }: { steps: { key: string; label: string }[]; current: number; failed?: string }) {
  const list = failed ? [...steps.slice(0, current + 1), { key: 'failed', label: failed }] : steps;
  const states = list.map((step, index) => (step.key === 'failed' ? 'fail' : index < current ? 'done' : index === current ? (failed ? 'done' : 'current') : 'todo'));
  const filled = states.filter((state, index) => index < states.length - 1 && state === 'done').length;
  const [width, setWidth] = useState(0);
  const inset = list.length ? width / (2 * list.length) : 0;
  const track = Math.max(0, width - inset * 2);
  const fill = (filled / Math.max(1, list.length - 1)) * track;
  const trackStyle = { left: inset, width: track };
  const fillStyle = { left: inset, width: fill };
  return (
    <View
      accessibilityLabel="Status progress"
      style={styles.stepper}
      onLayout={event => {
        const next = Math.round(event.nativeEvent.layout.width);
        setWidth(currentWidth => (currentWidth === next ? currentWidth : next));
      }}>
      <View style={[styles.stepTrack, trackStyle]} />
      {fill > 0 && <View style={[styles.stepFill, fillStyle]} />}
      <View style={styles.stepRow}>
        {list.map((step, index) => <Step key={step.key} state={states[index]} label={step.label} index={index} />)}
      </View>
    </View>
  );
}

function Step({ state, label, index }: { state: string; label: string; index: number }) {
  const labelStyle = state === 'fail' ? styles.stepFail : state === 'current' || state === 'done' ? styles.stepCurrent : styles.stepTodo;
  return (
    <View style={styles.step}>
      {state === 'done' || state === 'fail' ? (
        <BrandDot fail={state === 'fail'}>
          {state === 'fail' ? <X size={14} color={colors.white} /> : <Check size={14} color={colors.white} />}
        </BrandDot>
      ) : (
        <View style={state === 'current' ? styles.dotCurrent : styles.dotTodo}>
          <AppText weight="extrabold" style={state === 'current' ? styles.dotNumOn : styles.dotNum}>{index + 1}</AppText>
        </View>
      )}
      <AppText weight="semibold" style={labelStyle}>{label}</AppText>
    </View>
  );
}

function BrandDot({ fail, children }: { fail?: boolean; children: ReactNode }) {
  const gradId = `dot-${useId().replace(/:/g, '')}`;
  return (
    <View style={styles.dotWrap}>
      {fail ? <View style={styles.dotFail} /> : (
        <Svg width={32} height={32}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="32" y2="12" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#102244" />
              <Stop offset="0.52" stopColor="#1854C7" />
              <Stop offset="0.82" stopColor="#4aa8f0" />
              <Stop offset="1" stopColor="#73C9FF" />
            </LinearGradient>
          </Defs>
          <Circle cx="16" cy="16" r="16" fill={`url(#${gradId})`} />
        </Svg>
      )}
      <View style={styles.dotIcon}>{children}</View>
    </View>
  );
}

function RoiBar({ value }: { value: number }) {
  const gradId = `roi-${useId().replace(/:/g, '')}`;
  const [width, setWidth] = useState(0);
  const fill = Math.max(0, Math.round((width * Math.min(100, value)) / 100));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="ROI progress toward target"
      style={styles.track}
      onLayout={event => {
        const next = Math.round(event.nativeEvent.layout.width);
        setWidth(current => (current === next ? current : next));
      }}>
      {fill > 0 && (
        <Svg width={fill} height={8}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2={Math.max(fill, 1)} y2={Math.max(fill, 1) * 0.36} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#102244" />
              <Stop offset="0.52" stopColor="#1854C7" />
              <Stop offset="0.82" stopColor="#4aa8f0" />
              <Stop offset="1" stopColor="#73C9FF" />
            </LinearGradient>
          </Defs>
          <Rect width={fill} height={8} rx={4} fill={`url(#${gradId})`} />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, gap: 14, paddingBottom: 28 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: colors.muted, fontSize: 15 },
  flex: { flex: 1, minWidth: 0 },
  hero: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 8, overflow: 'hidden' },
  heroCopy: { paddingRight: 108 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  backText: { color: colors.royal, fontSize: 13 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase' },
  heroTitle: { color: colors.ink, fontSize: 32, letterSpacing: -1, marginTop: 8 },
  heroDesc: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, borderTopWidth: 1, borderTopColor: '#e7eaf1', paddingTop: 8 },
  stat: { width: '50%', paddingTop: 10, paddingRight: 10 },
  statLabel: { color: colors.subtle, fontSize: 12 },
  statValue: { color: colors.ink, fontSize: 16, letterSpacing: -0.3, marginTop: 2 },
  card: { backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 4 },
  cardTitle: { color: colors.ink, fontSize: 16, marginBottom: 8 },
  badge: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12 },
  field: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f4f8', gap: 2 },
  fieldLabel: { color: colors.muted, fontSize: 13 },
  fieldValue: { color: colors.heading, fontSize: 15 },
  fieldNote: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  progressBlock: { marginTop: 12, gap: 6 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressPct: { color: colors.ink, fontSize: 14 },
  track: { height: 8, borderRadius: 999, backgroundColor: '#edf0f5', overflow: 'hidden' },
  stepper: { paddingVertical: 4 },
  stepTrack: { position: 'absolute', top: 14, height: 3, borderRadius: 3, backgroundColor: '#e7eaf1' },
  stepFill: { position: 'absolute', top: 14, height: 3, borderRadius: 3, backgroundColor: colors.royal },
  stepRow: { flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center', gap: 8 },
  stepTodo: { color: colors.muted, fontSize: 10, textAlign: 'center' },
  stepCurrent: { color: colors.heading, fontSize: 10, textAlign: 'center' },
  stepFail: { color: colors.danger, fontSize: 10, textAlign: 'center' },
  dotWrap: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  dotIcon: { position: 'absolute' },
  dotFail: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.danger },
  dotTodo: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f1f4f9', borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  dotCurrent: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.royal, alignItems: 'center', justifyContent: 'center' },
  dotNum: { color: colors.muted, fontSize: 12 },
  dotNumOn: { color: colors.royal, fontSize: 12 },
  timeItem: { flexDirection: 'row', gap: 12, paddingBottom: 18 },
  timeLine: { position: 'absolute', left: 6, top: 18, bottom: 0, width: 2, backgroundColor: colors.borderStrong },
  timeDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.white, borderWidth: 3, borderColor: colors.royal, marginTop: 2 },
  timeCopy: { flex: 1, gap: 2 },
  timeTitle: { color: colors.ink, fontSize: 14 },
  timeWhen: { color: colors.muted, fontSize: 12 },
  timeDetail: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  stateIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 8 },
  stateTitle: { color: colors.heading, fontSize: 18, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 8 },
  btnInk: { color: colors.ink, fontSize: 14 },
});
