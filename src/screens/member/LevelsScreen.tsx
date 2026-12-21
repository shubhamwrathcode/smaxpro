import { useEffect, useId, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AlertCircle, CheckCircle2, Layers, Lock, RefreshCw, Target } from 'lucide-react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { formatPercent } from '../../lib/format';
import { useQuery } from '../../lib/useQuery';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { PlanDetails, TeamOverview } from '../../services/member';
import { colors } from '../../theme/colors';

const NOTE = 'A direct counts once after first paid package activation. Level income pays only on later daily ROI credits inside both unlock and distribution depth.';
const GROUPS: [number, number, string][] = [
  [1, 1, 'L1'],
  [2, 2, 'L2'],
  [3, 10, 'Levels 3–10'],
  [11, 20, 'Levels 11–20'],
  [21, 30, 'Levels 21–30'],
];

type LevelState = 'unlocked' | 'next' | 'locked';

export function LevelsScreen() {
  const plan = useQuery(['plan'], () => api.plan.get());
  const ov = useQuery(['team', 'overview'], () => api.team.overview());
  const [sel, setSel] = useState<number | null>(null);
  const p = plan.data;
  const o = ov.data;
  const max = o?.maxLevels ?? p?.levels?.maxLevels ?? 30;
  const per = o?.levelsPerQualifyingDirect ?? p?.levels?.levelsPerQualifyingDirect ?? 2;
  const unlocked = o ? o.unlockedLevels : 0;
  const payable = o ? (o.payableLevels ?? unlocked) : 0;
  const depth = o?.distributionDepth ?? max;

  useEffect(() => {
    if (o && sel === null) setSel(Math.min(max, unlocked + 1));
  }, [o, sel, max, unlocked]);

  if ((plan.error && !p) || (ov.error && !o)) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <ErrorState error={plan.error || ov.error} onRetry={() => { plan.refetch(); ov.refetch(); }} />
        </View>
      </ScrollView>
    );
  }

  const ready = !!(p && o && sel !== null);
  const lv = sel || 1;
  const safePer = per > 0 ? per : 2;
  const need = Math.ceil(lv / safePer);
  const state: LevelState = lv <= payable ? 'unlocked' : lv === unlocked + 1 ? 'next' : 'locked';
  const rate = p?.levels?.allocation?.find(item => item.level === lv)?.ratePercent;
  const groups = GROUPS.filter(([from]) => from <= max);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <Hero per={per} max={max} payable={payable} depth={depth} overview={o} unlocked={unlocked} />
      <View accessibilityLabel="Level journey" style={styles.card}>
        {!ready || !p ? <Bones /> : (
          <Journey
            max={max}
            payable={payable}
            unlocked={unlocked}
            selected={lv}
            plan={p}
            groups={groups}
            onSelect={setSel}
          />
        )}
      </View>
      {ready && o && (
        <>
          <Detail state={state} level={lv} need={need} rate={rate} depth={depth} payable={payable} unlocked={unlocked} qualifying={o.qualifyingReferrals} />
          <View style={styles.note}><AppText style={styles.noteText}>{o.qualificationNote || NOTE}</AppText></View>
          {(p.levels?.pending?.length ?? 0) > 0 && (
            <Alert tone="warning" title="Plan notes still open">
              {(p.levels?.pending || []).map(item => (
                <AppText key={item} style={styles.pendingItem}>• {item}</AppText>
              ))}
            </Alert>
          )}
          <View style={styles.note}>
            <AppText style={styles.noteText}>Levels describe how deep your network reaches for level income. They do not represent earnings, and no amount is guaranteed.</AppText>
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Hero({ per, max, payable, depth, overview, unlocked }: {
  per: number;
  max: number;
  payable: number;
  depth: number;
  overview?: TeamOverview;
  unlocked: number;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const next = unlocked >= max
    ? 'All unlocked'
    : `Levels ${unlocked + 1}–${Math.min(max, unlocked + per)}`;
  return (
    <View style={styles.hero}>
      <PageHeroDecor />
      <View style={styles.heroCopy}>
        <View style={styles.kicker}>
          <BrandBar />
          <Layers size={13} color={colors.royal} />
          <AppText weight="bold" style={styles.kickerText}>My network</AppText>
        </View>
        <View style={styles.titleRow}>
          <AppText weight="extrabold" style={styles.h1}>Level </AppText>
          <GradientSerif text="overview" size={34} />
        </View>
        <AppText style={styles.lead}>
          Each qualifying direct unlocks {per} levels (up to {max}). Level income pays only through payable depth {payable} (min of unlock and admin depth {depth}).
        </AppText>
      </View>
      {overview && (
        <View style={styles.stats}>
          <Stat wide={wide} edge label="Payable levels" value={`${payable} / ${max}`} hint={`${unlocked} unlocked · depth ${depth}`} />
          <Stat wide={wide} after edge={wide} label="Qualifying directs" value={String(overview.qualifyingReferrals)} />
          <Stat wide={wide} after={wide} edge={!wide} label="Next unlock" value={next} hint={unlocked >= max ? '' : '1 more qualifying direct'} />
        </View>
      )}
    </View>
  );
}

function BrandBar() {
  const id = `lv-bar-${useId().replace(/:/g, '')}`;
  return (
    <Svg width={20} height={2}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.36">
          <Stop offset="0" stopColor="#102244" />
          <Stop offset="0.52" stopColor="#1854C7" />
          <Stop offset="0.82" stopColor="#4aa8f0" />
          <Stop offset="1" stopColor="#73C9FF" />
        </LinearGradient>
      </Defs>
      <Rect width={20} height={2} rx={1} fill={`url(#${id})`} />
    </Svg>
  );
}

function Stat({ label, value, hint, edge, wide, after }: { label: string; value: string; hint?: string; edge?: boolean; wide?: boolean; after?: boolean }) {
  return (
    <View style={[wide ? styles.statWide : styles.stat, edge && styles.statEdge, after && styles.statAfter]}>
      <AppText weight="bold" style={styles.statLabel}>{label}</AppText>
      <AppText weight="extrabold" style={styles.statValue}>{value}</AppText>
      {!!hint && <AppText style={styles.statHint}>{hint}</AppText>}
    </View>
  );
}

function Journey({ max, payable, unlocked, selected, plan, groups, onSelect }: {
  max: number;
  payable: number;
  unlocked: number;
  selected: number;
  plan: PlanDetails;
  groups: [number, number, string][];
  onSelect: (level: number) => void;
}) {
  const levels = Array.from({ length: max }, (_, index) => index + 1);

  return (
    <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator accessibilityLabel="Levels" contentContainerStyle={styles.track}>
      <View>
        <View style={styles.lineBox}>
          <View pointerEvents="none" style={styles.bars}>
            {levels.filter(n => n > 1).map(n => {
              const place = { left: (n - 2) * 74 + 37 };
              return (
                <View key={n} style={[styles.barSlot, place]}>
                  {n <= payable ? <BrandLine width={74} height={3} /> : <View style={styles.barIdle} />}
                </View>
              );
            })}
          </View>
          <View style={styles.lineH}>
            {levels.map(n => (
              <LevelStep
                key={n}
                n={n}
                on={n <= payable}
                next={n === unlocked + 1}
                selected={selected === n}
                onPress={() => onSelect(n)}
              />
            ))}
          </View>
        </View>
        <View style={styles.groups}>
          {groups.map(([from, to, label]) => {
            const rate = plan.levels?.allocation?.find(item => item.level === from)?.ratePercent;
            const span = { width: (to - from + 1) * 74 };
            return (
              <View key={label} style={[styles.groupCell, span]}>
                <AppText weight="extrabold" style={styles.groupText}>
                  {label} · {formatPercent(rate)}{from !== to ? ' each' : ''}
                </AppText>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

function LevelStep({ n, on, next, selected, onPress }: {
  n: number;
  on: boolean;
  next: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const labelStyle = on ? styles.stepLabelOn : styles.stepLabel;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Level ${n}`}
      onPress={onPress}
      style={styles.stepH}>
      <View style={[styles.dotWrap, selected && styles.dotSel]}>
        {selected && <View style={styles.selRing} />}
        {next && <View style={styles.nextRing} />}
        <View style={[styles.dot, on && styles.dotClear, next && styles.dotNext]}>
          {on && <OnFill />}
          {on ? <CheckCircle2 size={18} color={colors.white} /> : <AppText weight="extrabold" style={next ? styles.dotNumOn : styles.dotNum}>{n}</AppText>}
        </View>
      </View>
      <AppText weight="bold" numberOfLines={1} style={labelStyle}>Level {n}</AppText>
    </Pressable>
  );
}

function BrandLine({ width, height }: { width: number; height: number }) {
  const id = `lv-line-${useId().replace(/:/g, '')}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.36">
          <Stop offset="0" stopColor="#102244" />
          <Stop offset="0.52" stopColor="#1854C7" />
          <Stop offset="0.82" stopColor="#4aa8f0" />
          <Stop offset="1" stopColor="#73C9FF" />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} rx={1.5} fill={`url(#${id})`} />
    </Svg>
  );
}

function OnFill() {
  const id = `lv-on-${useId().replace(/:/g, '')}`;
  return (
    <Svg width={44} height={44} style={styles.fillSvg}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#102244" />
          <Stop offset="0.52" stopColor="#1854C7" />
          <Stop offset="0.82" stopColor="#4aa8f0" />
          <Stop offset="1" stopColor="#73C9FF" />
        </LinearGradient>
      </Defs>
      <Circle cx={22} cy={22} r={22} fill={`url(#${id})`} />
    </Svg>
  );
}

function Detail({ state, level, need, rate, depth, payable, unlocked, qualifying }: {
  state: LevelState;
  level: number;
  need: number;
  rate?: string | number;
  depth: number;
  payable: number;
  unlocked: number;
  qualifying: number;
}) {
  const done = Math.min(qualifying, need);
  const pct = Math.max(0, Math.min(100, (done / need) * 100));
  const fill = { width: `${pct}%` as const };
  const badge = state === 'unlocked'
    ? 'Payable'
    : state === 'next'
      ? 'Next to unlock'
      : level <= unlocked ? 'Unlocked (outside depth)' : 'Locked';
  const tone = state === 'unlocked' ? styles.badgeGreen : state === 'next' ? styles.badgeBlue : styles.badgeGray;
  const toneText = state === 'unlocked' ? styles.badgeGreenText : state === 'next' ? styles.badgeBlueText : styles.badgeGrayText;
  return (
    <View accessibilityLiveRegion="polite" style={styles.cardPad}>
      <View style={styles.detailHead}>
        <View style={styles.detailTitle}>
          <StateIcon state={state} />
          <View style={styles.flex}>
            <AppText weight="bold" style={styles.metricLabel}>Selected</AppText>
            <AppText weight="extrabold" style={styles.levelTitle}>Level {level}</AppText>
          </View>
        </View>
        <View style={[styles.badge, tone]}>
          <AppText weight="semibold" style={toneText}>{badge}</AppText>
        </View>
      </View>
      <View style={styles.kv}>
        <Kv label="Requirement" value={`${need} qualifying direct referral${need === 1 ? '' : 's'}`} />
        <Kv label="Your qualifying directs" value={String(qualifying)} />
        <Kv label="Level allocation" value={rate != null ? formatPercent(rate) : '—'} />
        <Kv label="Distribution depth" value={`${depth} · payable through ${payable}`} />
      </View>
      <View style={styles.progressBlock}>
        <View style={styles.progressHead}>
          <AppText style={styles.progressLabel}>Qualifying referral progress</AppText>
          <AppText weight="bold" style={styles.progressCount}>{done} / {need}</AppText>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={`Progress to level ${level}`}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
          style={styles.barTrack}>
          <View style={[styles.progressFill, fill]}>
            <ProgressFill />
          </View>
        </View>
      </View>
    </View>
  );
}

function ProgressFill() {
  const id = `lv-prog-${useId().replace(/:/g, '')}`;
  return (
    <Svg width="100%" height={8} style={styles.fillSvg}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.36">
          <Stop offset="0" stopColor="#102244" />
          <Stop offset="0.52" stopColor="#1854C7" />
          <Stop offset="0.82" stopColor="#4aa8f0" />
          <Stop offset="1" stopColor="#73C9FF" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={8} fill={`url(#${id})`} />
    </Svg>
  );
}

function StateIcon({ state }: { state: LevelState }) {
  const id = `lv-ico-${useId().replace(/:/g, '')}`;
  const icon = state === 'unlocked'
    ? <CheckCircle2 size={18} color={colors.white} />
    : state === 'next'
      ? <Target size={18} color={colors.white} />
      : <Lock size={18} color="#b45309" />;
  if (state === 'locked') return <View style={styles.icoAmber}>{icon}</View>;
  return (
    <View style={styles.ico}>
      <Svg width={42} height={42} style={styles.fillSvg}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#102244" />
            <Stop offset="0.6" stopColor="#1854C7" />
            <Stop offset="1" stopColor="#73C9FF" />
          </LinearGradient>
        </Defs>
        <Rect width={42} height={42} rx={14} fill={`url(#${id})`} />
      </Svg>
      {icon}
    </View>
  );
}

function Kv({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kvRow}>
      <AppText style={styles.kvLabel}>{label}</AppText>
      <AppText weight="semibold" style={styles.kvValue}>{value}</AppText>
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
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, overflow: 'hidden' },
  heroCopy: { paddingRight: 108 },
  rings: { position: 'absolute', right: -36, top: -36 },
  art: { position: 'absolute', right: 12, top: 16, opacity: 0.95 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 12 },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 6 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 18, borderTopWidth: 1, borderTopColor: '#eef1f6' },
  stat: { width: '50%', paddingTop: 14, paddingRight: 14, paddingBottom: 4, gap: 2 },
  statWide: { width: '33.33%', paddingTop: 14, paddingRight: 14, paddingBottom: 4, gap: 2 },
  statEdge: { borderRightWidth: 1, borderRightColor: '#eef1f6', marginRight: 0 },
  statAfter: { paddingLeft: 14 },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 20, letterSpacing: -0.4 },
  statHint: { color: colors.subtle, fontSize: 11, lineHeight: 15 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardPad: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 20 },
  track: { paddingVertical: 26, paddingHorizontal: 10, paddingBottom: 18 },
  lineBox: { position: 'relative' },
  lineH: { flexDirection: 'row', alignItems: 'flex-start', zIndex: 1 },
  bars: { position: 'absolute', left: 0, right: 0, top: 0, height: 44 },
  stepH: { width: 74, alignItems: 'center', gap: 8, zIndex: 1 },
  barSlot: { position: 'absolute', top: 20.5, width: 74, height: 3 },
  barIdle: { width: 74, height: 3, backgroundColor: '#e6ecf5' },
  dotWrap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  dotSel: { transform: [{ scale: 1.12 }] },
  selRing: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 3, borderColor: colors.royal },
  nextRing: { position: 'absolute', width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(24, 84, 199, 0.18)' },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, borderWidth: 2, borderColor: '#dfe6f2' },
  dotClear: { borderWidth: 0, backgroundColor: 'transparent' },
  dotNext: { borderColor: colors.royal },
  dotNum: { color: colors.subtle, fontSize: 14, lineHeight: 16, marginTop: -2, textAlign: 'center' },
  dotNumOn: { color: colors.royal, fontSize: 14, lineHeight: 16, marginTop: -2, textAlign: 'center' },
  stepLabel: { color: colors.subtle, fontSize: 11 },
  stepLabelOn: { color: colors.royal, fontSize: 11 },
  fillSvg: { position: 'absolute', left: 0, top: 0 },
  groups: { flexDirection: 'row', marginTop: 6 },
  groupCell: { borderTopWidth: 1, borderTopColor: '#eef1f6', paddingTop: 6 },
  groupText: { color: '#a3adc2', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center' },
  detailHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  detailTitle: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  flex: { flex: 1, minWidth: 0 },
  metricLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  levelTitle: { color: colors.ink, fontSize: 26, letterSpacing: -0.6 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeGreen: { backgroundColor: colors.successSoft },
  badgeGreenText: { color: colors.success, fontSize: 12 },
  badgeBlue: { backgroundColor: '#eef4ff' },
  badgeBlueText: { color: colors.royal, fontSize: 12 },
  badgeGray: { backgroundColor: '#f1f5f9' },
  badgeGrayText: { color: '#475569', fontSize: 12 },
  kv: { marginTop: 18 },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: colors.border },
  kvLabel: { color: colors.muted, fontSize: 14, flex: 1 },
  kvValue: { color: colors.ink, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  progressBlock: { marginTop: 18, gap: 8 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  progressLabel: { color: colors.muted, fontSize: 13, flex: 1 },
  progressCount: { color: colors.ink, fontSize: 13 },
  barTrack: { height: 8, borderRadius: 999, backgroundColor: '#edf0f5', overflow: 'hidden' },
  progressFill: { height: 8, overflow: 'hidden' },
  ico: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  icoAmber: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7e8', borderWidth: 1, borderColor: '#fde7b8' },
  note: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 16 },
  noteText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  pendingItem: { color: colors.warningText, fontSize: 13, lineHeight: 18, marginTop: 4 },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retry: { color: colors.text, fontSize: 14 },
});
