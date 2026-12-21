import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertCircle, ChevronLeft, GitBranch, Medal, RefreshCw, Zap } from 'lucide-react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Amount, PrivacyProvider } from '../../components/portal';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { RankSnapshot } from '../../services/member';
import { colors } from '../../theme/colors';

const PENDING_NOTE = 'Until thresholds are set, your rank and qualification progress cannot be calculated.';
const SPLIT_NOTE = 'Shows how your team volume splits against the proposed 50/50 rule. Progress toward a specific rank will appear once thresholds are configured.';

export function RankScreen() {
  return (
    <PrivacyProvider>
      <RankBody />
    </PrivacyProvider>
  );
}

function RankBody() {
  const { go } = useMemberNav();
  const q = useQuery(['team', 'rank'], () => api.team.rank());
  const d = q.data;

  if (!d && q.loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.royal} />
        <AppText style={styles.loadingText}>Loading…</AppText>
      </View>
    );
  }
  if (!d) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
        <View style={styles.card}><ErrorState error={q.error} onRetry={q.refetch} /></View>
      </ScrollView>
    );
  }

  const rankName = d.currentRank ? d.currentRank.name : 'Unranked';
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <PageHeroDecor />
        <Pressable accessibilityRole="button" onPress={() => go('/app/team')} style={styles.back}>
          <ChevronLeft size={16} color={colors.royal} />
          <AppText weight="semibold" style={styles.backText}>My team</AppText>
        </Pressable>
        <View style={styles.heroRow}>
          <View style={[styles.flex, styles.heroCopy]}>
            <View style={styles.kicker}>
              <View style={styles.kickerBar} />
              <Medal size={13} color={colors.royal} />
              <AppText weight="bold" style={styles.kickerText}>Rank rewards</AppText>
            </View>
            <AppText weight="extrabold" style={styles.h1}>{rankName}</AppText>
            <AppText style={styles.lead}>
              Rank volume counts up to {d.rule.powerLegPercent}% from your power leg and {d.rule.remainingLegsPercent}% from remaining legs combined (proposed).
            </AppText>
          </View>
          <MedalBadge locked={!d.currentRank} />
        </View>
      </View>

      {d.pendingConfiguration && (
        <Alert tone="warning" title="Rank configuration is pending">
          {[...(d.pending || []), PENDING_NOTE].map(item => (
            <AppText key={item} style={styles.pendingItem}>• {item}</AppText>
          ))}
        </Alert>
      )}

      <Stat
        icon={<Medal size={18} color="#b45309" />}
        tone="amber"
        label="Current rank"
        value={rankName}
        hint={d.pendingConfiguration ? 'Pending configuration' : undefined}
      />
      <Stat
        icon={<Zap size={18} color="#1d4fb3" />}
        tone="violet"
        label="Power leg volume"
        value={d.powerLeg ? <Amount value={d.powerLeg.volume} weight="extrabold" style={styles.statValue} /> : '$0.00'}
        hint={d.powerLeg ? `${d.powerLeg.memberName} · ${d.powerLeg.sharePercent}% of team volume` : 'No legs yet'}
      />
      <Stat
        icon={<GitBranch size={18} color="#0b74b5" />}
        tone="cyan"
        label="Remaining legs volume"
        value={<Amount value={d.remainingLegs.volume} weight="extrabold" style={styles.statValue} />}
        hint={`${d.remainingLegs.count} leg${d.remainingLegs.count === 1 ? '' : 's'} · ${d.remainingLegs.sharePercent}% of team volume`}
      />

      <View style={styles.card}>
        <AppText weight="bold" style={styles.cardTitle}>Qualification progress</AppText>
        <View style={styles.pad}>
          {d.qualificationProgress ? (
            d.qualificationProgress.map((item, index) => (
              <Meter key={item.label} label={item.label} percent={item.percent} id={`rank-q-${index}`} />
            ))
          ) : (
            <>
              <Meter label={`Power leg share (max ${d.rule.powerLegPercent}%)`} percent={d.powerLeg ? d.powerLeg.sharePercent : 0} id="power-share" />
              <Meter label={`Remaining legs share (needs ${d.rule.remainingLegsPercent}%)`} percent={d.remainingLegs.sharePercent} id="rest-share" />
              <AppText style={styles.fine}>{SPLIT_NOTE}</AppText>
            </>
          )}
        </View>
      </View>

      <View style={styles.card}>
        <AppText weight="bold" style={styles.cardTitle}>Volume by leg</AppText>
        {d.legs.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Medal size={22} color={colors.royal} /></View>
            <AppText weight="bold" style={styles.emptyTitle}>No legs yet</AppText>
            <AppText style={styles.emptyBody}>Each direct referral starts a new leg.</AppText>
          </View>
        ) : (
          <Legs data={d} />
        )}
      </View>
    </ScrollView>
  );
}

function MedalBadge({ locked }: { locked: boolean }) {
  return (
    <View style={locked ? styles.medalRingOff : styles.medalRingOn}>
      <View style={styles.medal}>
        <Svg width={96} height={96} style={styles.fillSvg}>
          <Defs>
            <RadialGradient id="rankMedal" cx="30%" cy="25%" r="75%">
              <Stop offset="0" stopColor={locked ? '#e2e8f0' : '#fde68a'} />
              <Stop offset="0.55" stopColor={locked ? '#94a3b8' : '#f59e0b'} />
              <Stop offset="1" stopColor={locked ? '#475569' : '#b45309'} />
            </RadialGradient>
          </Defs>
          <Circle cx={48} cy={48} r={48} fill="url(#rankMedal)" />
        </Svg>
        <Medal size={44} color={colors.white} />
      </View>
    </View>
  );
}

function Stat({ icon, tone, label, value, hint }: {
  icon: ReactNode;
  tone: 'amber' | 'violet' | 'cyan';
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  const tile = tone === 'amber' ? styles.tileAmber : tone === 'violet' ? styles.tileViolet : styles.tileCyan;
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>
        <AppText weight="semibold" style={styles.statLabel}>{label}</AppText>
        <View style={[styles.tile, tile]}>{icon}</View>
      </View>
      {typeof value === 'string' ? <AppText weight="extrabold" style={styles.statValue}>{value}</AppText> : value}
      {!!hint && <AppText style={styles.statHint}>{hint}</AppText>}
    </View>
  );
}

function Meter({ label, percent, id }: { label: string; percent: number | string; id: string }) {
  const pct = Math.max(0, Math.min(100, Number(percent) || 0));
  const fill = { width: `${pct}%` as const };
  return (
    <View style={styles.meter}>
      <View style={styles.meterHead}>
        <AppText style={styles.meterLabel}>{label}</AppText>
        <AppText weight="semibold" style={styles.meterValue}>{percent}%</AppText>
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }} style={styles.track}>
        <View style={[styles.fill, fill]}>
          <Svg width="100%" height={8}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#102244" />
                <Stop offset="0.52" stopColor="#1854C7" />
                <Stop offset="1" stopColor="#73C9FF" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={8} fill={`url(#${id})`} />
          </Svg>
        </View>
      </View>
    </View>
  );
}

function Legs({ data }: { data: RankSnapshot }) {
  const maxV = Number(data.legs[0].volume.amount) || 1;
  return (
    <View style={styles.legs}>
      {data.legs.map((leg, index) => {
        const width = Math.max(2, Math.min(100, (Number(leg.volume.amount) / maxV) * 100));
        const fill = { width: `${width}%` as const };
        const power = index === 0;
        return (
          <View key={leg.id} style={styles.leg}>
            <View style={styles.legHead}>
              <View style={styles.legName}>
                <AppText weight="semibold" style={styles.legText}>{leg.name}</AppText>
                {power && (
                  <View style={styles.badge}>
                    <AppText weight="semibold" style={styles.badgeText}>Power leg</AppText>
                  </View>
                )}
              </View>
              <Amount value={leg.volume} weight="bold" style={styles.legAmt} />
            </View>
            <View style={styles.lbTrack}>
              <View style={[styles.fill, fill]}>
                <Svg width="100%" height={10}>
                  <Defs>
                    <LinearGradient id={`rank-leg-${index}`} x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor="#102244" />
                      <Stop offset="1" stopColor={power ? '#1854C7' : '#73C9FF'} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height={10} rx={5} fill={`url(#rank-leg-${index})`} />
                </Svg>
              </View>
            </View>
          </View>
        );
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
  flex: { flex: 1, minWidth: 0 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  loadingText: { color: colors.muted, fontSize: 14 },
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 12, overflow: 'hidden' },
  heroCopy: { paddingRight: 108 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  backText: { color: colors.royal, fontSize: 13 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2, lineHeight: 36, marginTop: 8 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 6 },
  medalRingOn: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245, 158, 11, 0.15)' },
  medalRingOff: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(148, 163, 184, 0.15)' },
  medal: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fillSvg: { position: 'absolute', left: 0, top: 0 },
  pendingItem: { color: colors.warningText, fontSize: 13, lineHeight: 18, marginTop: 4 },
  stat: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 6 },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statLabel: { color: colors.muted, fontSize: 13, flex: 1 },
  tile: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileAmber: { backgroundColor: '#fff7e8' },
  tileViolet: { backgroundColor: '#eaf3ff' },
  tileCyan: { backgroundColor: '#eaf7ff' },
  statValue: { color: colors.ink, fontSize: 26, letterSpacing: -0.5 },
  statHint: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardTitle: { color: colors.ink, fontSize: 16, paddingHorizontal: 16, paddingTop: 16 },
  pad: { padding: 16, gap: 14 },
  meter: { gap: 6 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  meterLabel: { color: colors.muted, fontSize: 13, flex: 1 },
  meterValue: { color: colors.ink, fontSize: 13 },
  track: { height: 8, borderRadius: 999, backgroundColor: '#edf0f5', overflow: 'hidden' },
  fill: { height: '100%', overflow: 'hidden' },
  fine: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
  legs: { padding: 16, gap: 14 },
  leg: { gap: 6 },
  legHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  legName: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  legText: { color: colors.ink, fontSize: 14 },
  legAmt: { fontSize: 13 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.warningSoft },
  badgeText: { color: colors.warning, fontSize: 11 },
  lbTrack: { height: 10, borderRadius: 999, backgroundColor: '#eef0f6', overflow: 'hidden' },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retry: { color: colors.text, fontSize: 14 },
});
