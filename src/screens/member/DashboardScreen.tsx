import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  AlertCircle, ArrowDownLeft, ArrowDownToLine, ArrowRight, ArrowUpFromLine, ArrowUpRight,
  Briefcase, Inbox, PiggyBank, ReceiptText, RefreshCw, Share2,
} from 'lucide-react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AreaChart } from '../../components/AreaChart';
import { Amount, CopyButton, EyeToggle, PrivacyProvider, Segmented, usePrivacy } from '../../components/portal';
import { AppText } from '../../components/ui/AppText';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { Button } from '../../components/ui/Button';
import { config } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { cyclePurchaseLocked, cycleStartsNew, cycleStatusLabel } from '../../lib/cycle';
import { formatDate, timeAgo, titleCase } from '../../lib/format';
import { formatMultiple, packageDays, packageMultiplier } from '../../lib/roi';
import { formatMoney } from '../../lib/money';
import { invalidate, useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { INCOME_TYPES, type DashboardSummary, type TeamOverview, type WalletSummary } from '../../services/member';
import { errorMessage } from '../../services/errors';
import { colors } from '../../theme/colors';

type Q<T> = { data?: T; error: { message?: string } | null; loading: boolean; refetch: () => Promise<void> };

const greet = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

const ACT = {
  earning: { Icon: ArrowDownLeft, bg: '#ecfbf3', fg: '#15803d' },
  withdrawal: { Icon: ArrowUpRight, bg: '#fff1f3', fg: '#be123c' },
  investment: { Icon: PiggyBank, bg: '#eef4ff', fg: '#1854C7' },
};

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

const DEST: Record<string, string> = {
  '/app/deposit': 'Deposit',
  '/app/withdrawals/new': 'Withdraw',
  '/app/transactions': 'Transaction History',
  '/app/investments': 'My Packages',
  '/app/investments/new': 'Explore Packages',
  '/app/earnings': 'Reward History',
  '/app/team/levels': 'Level Overview',
  '/app/team': 'Referral Program',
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

function AmberBadge({ children }: { children: string }) {
  return (
    <View style={[styles.badge, styles.amberBadge]}>
      <AppText weight="semibold" style={styles.badgeAmber}>{children}</AppText>
    </View>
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
          <RefreshCw size={14} color={colors.text} />
          <AppText weight="semibold" style={styles.btnDark}>Try again</AppText>
        </Button>
      )}
    </View>
  );
}

function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={styles.state}>
      <View style={styles.stateIcon}><Inbox size={22} color={colors.royal} /></View>
      <AppText weight="bold" style={styles.stateTitle}>{title}</AppText>
      {body ? <AppText style={styles.stateBody}>{body}</AppText> : null}
      {action}
    </View>
  );
}

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <AppText weight="semibold" style={styles.link}>{label}</AppText>
    </Pressable>
  );
}

function BtnFace({ icon, label, color }: { icon: ReactNode; label: string; color: string }) {
  return (
    <>
      {icon}
      <AppText weight="semibold" style={color === colors.white ? styles.btnLight : styles.btnDark}>{label}</AppText>
    </>
  );
}

function WalletCard({ wallet, sum, open }: { wallet: Q<WalletSummary>; sum: Q<DashboardSummary>; open: (path: string) => void }) {
  const { hidden } = usePrivacy();
  const w = wallet.data;
  const total = w ? Number(w.total.amount) : 0;
  const avail = w ? Number(w.available.amount) : 0;
  const availFlex = { flex: total > 0 ? avail : 1 };
  const holdFlex = { flex: total > 0 ? Math.max(Number(w?.reserved.amount), 0.0001) : 0.0001 };
  return (
    <View accessibilityLabel="Wallet overview" style={styles.wallet}>
      <Svg style={styles.waves} viewBox="0 0 400 260" pointerEvents="none">
        <Defs>
          <LinearGradient id="dbw" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#1854C7" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#73C9FF" stopOpacity="0.5" />
          </LinearGradient>
        </Defs>
        {[0, 1, 2, 3, 4].map(i => (
          <Path key={i} d={`M-20 ${180 - i * 26} C 90 ${120 - i * 30}, 180 ${240 - i * 24}, 420 ${110 - i * 22}`} fill="none" stroke="url(#dbw)" strokeWidth="1.2" strokeDasharray="8 10" />
        ))}
      </Svg>
      <View style={styles.walletTop}>
        <View style={styles.flex}>
          <AppText weight="bold" style={styles.metric}>Total wallet balance</AppText>
          <View style={styles.balance}>
            {wallet.error ? (
              <AppText weight="bold" style={styles.unavail}>Balance unavailable</AppText>
            ) : !w ? (
              <View style={[styles.bone, styles.boneBalance]} />
            ) : (
              <Amount value={w.total} weight="extrabold" style={styles.balanceText} />
            )}
          </View>
        </View>
        <EyeToggle />
      </View>
      {wallet.error && (
        <AppText style={styles.walletErr}>
          We could not load your balance.{' '}
          <AppText weight="semibold" style={styles.link} onPress={wallet.refetch}>Try again</AppText>
        </AppText>
      )}
      {w && (
        <>
          <View accessibilityElementsHidden={hidden} style={styles.split}>
            <View style={[styles.splitAvail, availFlex]} />
            <View style={[styles.splitHold, holdFlex]} />
          </View>
          <View style={styles.cats}>
            <Cat swatch="#1854C7" label="Available" hint="Can be withdrawn or invested" value={<Amount value={w.available} />} />
            <Cat swatch="#f5b84a" label="Reserved" hint="Held for pending withdrawals" value={<Amount value={w.reserved} />} />
            <Cat swatch="#16a34a" label="Total credited rewards" hint="Net, after deductions" value={sum.data ? <Amount value={sum.data.totalEarned} /> : <AppText>—</AppText>} last />
          </View>
        </>
      )}
      <View style={styles.actions}>
        <Button style={styles.action} onPress={() => open('/app/deposit')}>
          <BtnFace icon={<ArrowDownToLine size={16} color={colors.white} />} label="Deposit" color={colors.white} />
        </Button>
        <Button variant="secondary" style={styles.action} onPress={() => open('/app/withdrawals/new')}>
          <BtnFace icon={<ArrowUpFromLine size={16} color={colors.ink} />} label="Withdraw" color={colors.ink} />
        </Button>
        <Button variant="ghost" style={styles.actionFull} onPress={() => open('/app/transactions')}>
          <BtnFace icon={<ReceiptText size={16} color={colors.ink} />} label="View transactions" color={colors.ink} />
        </Button>
      </View>
    </View>
  );
}

function Cat({ swatch, label, hint, value, last }: { swatch: string; label: string; hint: string; value: ReactNode; last?: boolean }) {
  const dot = { backgroundColor: swatch };
  return (
    <View style={[styles.cat, !last && styles.catLine]}>
      <View style={[styles.swatch, dot]} />
      <AppText weight="semibold" style={styles.catLabel}>{label}</AppText>
      <View style={styles.catValue}>{value}</View>
      <AppText style={styles.catHint}>{hint}</AppText>
    </View>
  );
}

function Summary({ sum, team }: { sum: Q<DashboardSummary>; team: Q<TeamOverview> }) {
  const d = sum.data;
  const t = team.data;
  const direct = d?.earningsByType.find(row => row.type === 'direct');
  return (
    <View accessibilityLabel="Account summary" style={styles.card}>
      <View style={styles.sumHero}>
        <AppText weight="bold" style={styles.metric}>Active package capital</AppText>
        <View style={styles.sumBig}>
          {d ? <Amount value={d.activeInvestment} weight="extrabold" style={styles.sumBigText} /> : <View style={[styles.bone, styles.boneCapital]} />}
        </View>
        <AppText style={styles.subtle}>
          {d ? (d.pendingInvestments ? `${d.pendingInvestments} pending activation` : 'No packages pending activation') : ' '}
        </AppText>
      </View>
      <View style={styles.sumList}>
        <Row label="Direct referrals" value={d ? String(d.directReferrals) : '—'} hint={d ? `${d.qualifyingReferrals} qualifying` : ''} />
        <Row label="Total network members" value={t ? String(t.teamSize) : (d ? String(d.teamSize) : '—')} />
        <Row
          label="Payable levels"
          value={d ? `${d.payableLevels ?? d.unlockedLevels} / ${d.maxLevels}` : '—'}
          hint={d?.distributionDepth != null ? `Depth ${d.distributionDepth}` : ''}
        />
        <Row label="Referral commissions" value={d ? <Amount value={direct?.net} /> : '—'} />
        <Row
          label="Pending withdrawals"
          value={d ? <Amount value={d.pendingWithdrawals.total} /> : '—'}
          hint={d ? `${d.pendingWithdrawals.count} request${d.pendingWithdrawals.count === 1 ? '' : 's'}` : ''}
          last
        />
      </View>
    </View>
  );
}

function Row({ label, value, hint, last }: { label: string; value: ReactNode; hint?: string; last?: boolean }) {
  return (
    <View style={[styles.sumRow, !last && styles.sumBorder]}>
      <AppText style={styles.sumLabel}>{label}</AppText>
      <View style={styles.sumRight}>
        {typeof value === 'string' ? <AppText weight="bold" style={styles.sumValue}>{value}</AppText> : value}
        {hint ? <AppText style={styles.sumHint}>{hint}</AppText> : null}
      </View>
    </View>
  );
}

function Rewards({ sum, open }: { sum: Q<DashboardSummary>; open: (path: string) => void }) {
  const [range, setRange] = useState('14');
  const d = sum.data;
  const series = d ? d.earningsSeries.slice(-Number(range)) : [];
  const total = series.reduce((acc, point) => acc + Number(point.value.amount), 0);
  const maxType = d ? Math.max(1, ...d.earningsByType.map(row => Number(row.net?.amount || 0))) : 1;
  return (
    <View style={styles.card}>
      <View style={styles.pad}>
        <View style={styles.between}>
          <View style={styles.flex}>
            <AppText weight="bold" style={styles.h3}>Reward activity</AppText>
            <AppText style={styles.subtle}>Net per day · credited and pending entries</AppText>
          </View>
          <Segmented label="Date range" value={range} onChange={setRange} options={[{ key: '7', label: '7D' }, { key: '14', label: '14D' }]} />
        </View>
        {!d ? <View style={[styles.bone, styles.boneChart]} /> : total <= 0 ? (
          <EmptyState title="No rewards yet" body="Your reward chart appears once an investment is active and entries are recorded." />
        ) : (
          <>
            <View style={styles.rwTotal}>
              <Amount value={{ amount: total.toFixed(2), currency: 'USD' }} weight="extrabold" style={styles.rwTotalText} />
              <AppText weight="semibold" style={styles.subtle}>in the last {range} days</AppText>
            </View>
            <AreaChart key={range} points={series} label={`Net reward entries per day, last ${range} days`} />
          </>
        )}
      </View>
      <View style={styles.types}>
        <AppText weight="bold" style={styles.metric}>Credited by category</AppText>
        {!d ? <Bones rows={5} /> : (
          <View style={styles.typeList}>
            {INCOME_TYPES.map(type => {
              const row = d.earningsByType.find(item => item.type === type.key);
              return (
                <View key={type.key} style={styles.typeRow}>
                  <View style={styles.between}>
                    <View style={styles.typeName}>
                      <AppText weight="semibold" style={styles.typeLabel}>{type.label}</AppText>
                      {type.key === 'rank' && <AmberBadge>Pending</AmberBadge>}
                    </View>
                    <Amount value={row?.net} />
                  </View>
                  <TypeBar ratio={Number(row?.net?.amount || 0) / maxType} />
                </View>
              );
            })}
          </View>
        )}
        <Pressable style={styles.more} onPress={() => open('/app/earnings')}>
          <AppText weight="semibold" style={styles.link}>Open reward history</AppText>
          <ArrowRight size={15} color={colors.royal} />
        </Pressable>
      </View>
    </View>
  );
}

function TypeBar({ ratio }: { ratio: number }) {
  const gradId = `type-${useId().replace(/:/g, '')}`;
  const [track, setTrack] = useState(0);
  const width = Math.max(0, Math.min(1, ratio)) * track;
  const tilt = width * Math.tan((20 * Math.PI) / 180);
  return (
    <View
      style={styles.typeTrack}
      onLayout={event => {
        const next = event.nativeEvent.layout.width;
        setTrack(current => (current === next ? current : next));
      }}>
      {width > 0 && (
        <Svg width={width} height={6}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2={width} y2={tilt} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#102244" />
              <Stop offset="0.52" stopColor="#1854C7" />
              <Stop offset="0.82" stopColor="#4aa8f0" />
              <Stop offset="1" stopColor="#73C9FF" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={width} height={6} rx={3} ry={3} fill={`url(#${gradId})`} />
        </Svg>
      )}
    </View>
  );
}

function Packages({ open }: { open: (path: string, title?: string) => void }) {
  const q = useQuery(['investments', 'active', 1], () => api.investments.list({ status: 'active', page: 1 }));
  const items = q.data?.items ?? [];
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <AppText weight="bold" style={styles.h3}>Active packages</AppText>
        <LinkText label="View all" onPress={() => open('/app/investments')} />
      </View>
      {q.loading ? <Bones rows={3} /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : items.length === 0 ? (
        <EmptyState
          title="No active packages"
          body="Choose an amount to see the package it matches."
          action={(
            <Button onPress={() => open('/app/investments/new')}>
              <BtnFace icon={<Briefcase size={16} color={colors.white} />} label="Explore packages" color={colors.white} />
            </Button>
          )}
        />
      ) : (
        <View style={styles.pkList}>
          {items.slice(0, 3).map(item => (
            <Pressable key={item.id} style={styles.pkRow} onPress={() => open(`/app/investments/${item.id}`, 'Package details')}>
              <View style={styles.pkIcon}><Briefcase size={17} color={colors.royal} /></View>
              <View style={styles.flex}>
                <View style={styles.between}>
                  <Amount value={item.amount} />
                  <StatusBadge status={item.status} />
                </View>
                <AppText style={styles.pkMeta}>
                  {formatMultiple(packageMultiplier(item))}{packageDays(item) != null ? ` · ${packageDays(item)} weekdays` : ''}{'\n'}
                  {item?.regularDailyRoi ? `${formatMoney(item.regularDailyRoi)} / weekday` : 'Mon–Fri'}{'\n'}
                  Activated {item?.activatedAt ? formatDate(item.activatedAt) : 'Not yet'}
                </AppText>
              </View>
              <ArrowRight size={16} color={colors.subtle} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function NetworkProgress({ team, plan, code, open }: {
  team: Q<TeamOverview>;
  plan: Q<{ levels?: { levelsPerQualifyingDirect?: number } }>;
  code?: string;
  open: (path: string) => void;
}) {
  const t = team.data;
  const per = t?.levelsPerQualifyingDirect ?? plan.data?.levels?.levelsPerQualifyingDirect ?? 2;
  const max = t ? t.maxLevels : 30;
  const unlocked = t ? t.unlockedLevels : 0;
  const payable = t ? (t.payableLevels ?? unlocked) : 0;
  const depth = t?.distributionDepth ?? max;
  const link = `${config.webOrigin}/register?ref=${encodeURIComponent(code || '')}`;
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <AppText weight="bold" style={styles.h3}>Network progress</AppText>
        <LinkText label="Level overview" onPress={() => open('/app/team/levels')} />
      </View>
      <View style={styles.pad}>
        {team.error && !t ? <ErrorState error={team.error} onRetry={team.refetch} /> : !t ? <Bones rows={4} /> : (
          <>
            <View style={styles.netNum}>
              <GradientSerif text={String(payable)} size={48} />
              <AppText weight="semibold" style={styles.subtle}>of {max} levels payable</AppText>
            </View>
            <View style={styles.netBar}>
              {Array.from({ length: max }, (_, i) => (
                <View key={i} style={[styles.netTick, i < payable && styles.netTickOn]} />
              ))}
            </View>
            <View style={styles.kv}>
              <Kv label="Qualifying direct referrals" value={`${t.qualifyingReferrals} of ${t.directReferrals}`} />
              <Kv label="Unlocked / depth" value={`${unlocked} unlocked · depth ${depth}`} />
              <Kv label="Next requirement" value={unlocked >= max ? 'All levels unlocked' : `1 more qualifying direct → levels ${unlocked + 1}–${Math.min(max, unlocked + per)}`} />
              <Kv label="Total network members" value={String(t.teamSize)} />
            </View>
            <View style={styles.netLink}>
              <AppText selectable style={styles.mono}>{link.replace(/^https?:\/\//, '')}</AppText>
              <CopyButton text={link} label="Copy link" />
            </View>
          </>
        )}
      </View>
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

function CycleCard({ sum, open }: { sum: Q<DashboardSummary>; open: (path: string) => void }) {
  const d = sum.data;
  const cycle = d?.earningCycle;
  const cap = d?.cap;
  const pct = Math.max(0, Math.min(100, Number(cap?.usedPercent) || 0));
  const bar = { width: `${pct}%` as const };
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <AppText weight="bold" style={styles.h3}>Earning cycle</AppText>
        <LinkText label="Cycle history" onPress={() => open('/app/earnings')} />
      </View>
      <View style={styles.pad}>
        {!d ? <Bones rows={4} /> : !cycle ? (
          <>
            <AppText style={styles.subtle}>The 4X cap starts with your first package purchase. Until then there is no cycle limit.</AppText>
            <View style={styles.kv}>
              <Kv label="Cap multiple" value={`${cap?.multiple || '4'}X`} />
              <Kv label="Cycle cap" value={formatMoney(cap?.limit)} />
              <Kv label="Eligible income" value={formatMoney(cap?.used)} />
            </View>
          </>
        ) : (
          <>
            <View style={styles.between}>
              <View style={styles.flex}>
                <AppText weight="bold" style={styles.metric}>Cycle {cycle?.cycleNumber}</AppText>
                <AppText weight="bold" style={styles.cycleStatus}>{cycleStatusLabel(cycle?.status)}</AppText>
              </View>
              <View style={[styles.badge, cyclePurchaseLocked(cycle) ? styles.amberBadge : styles.cycleBadge]}>
                <AppText weight="semibold" style={cyclePurchaseLocked(cycle) ? styles.badgeAmber : styles.cycleBadgeText}>
                  {cap?.multiple || cycle?.capMultiple}X cap
                </AppText>
              </View>
            </View>
            <View style={styles.cycleTrack}>
              <View style={[styles.cycleFill, bar]} />
            </View>
            <AppText style={styles.subtle}>
              {pct}% of the cycle cap used. The cap is {formatMoney(cap?.limit)} — cycle investment × {cap?.multiple}. ROI, direct, level, rank, and matching all count.
            </AppText>
            <View style={styles.kv}>
              <Kv label="Cycle investment" value={formatMoney(cycle?.investmentAmount)} />
              <Kv label="Package entitlement" value={formatMoney(cycle?.packageEntitlement)} />
              <Kv label="Eligible income" value={formatMoney(cycle?.eligibleIncome)} />
              <Kv label="Remaining payable" value={formatMoney(cycle?.remainingPayable)} />
              <Kv label="Weekday ROI" value={formatMoney(cycle?.roiDailyAmount)} />
              <Kv label="ROI weekdays left" value={String(cycle?.roiRemainingDays ?? '—')} />
            </View>
            <AppText style={styles.subtle}>
              {cycle?.scheduleRevised
                ? 'Referral, level, rank, or matching income revised the ROI schedule. Remaining payable is the cap minus income already credited. ROI already credited is not paid again.'
                : 'Until referral, level, rank, or matching income arrives, package ROI stops when the package target is paid. Package entitlement stays amount × multiplier.'}
            </AppText>
            {cycle?.status === 'reinvest_window' && (
              <AppText style={styles.cycleNote}>
                Income reached the 4X cap, so further credits are paused. Login, wallet, and withdrawals still work. Buy a package before {formatDate(cycle?.reinvestDeadline, true)} to start a new cycle.
              </AppText>
            )}
            {cyclePurchaseLocked(cycle) && (
              <AppText style={styles.cycleNote}>The 10-day window has ended. A new package purchase stays locked until an admin approves another purchase.</AppText>
            )}
            {cycleStartsNew(cycle) && cycle?.canReinvest && cycle?.status !== 'reinvest_window' && (
              <AppText style={styles.cycleNote}>An admin approved another purchase. The next package purchase starts a new cycle and turns earning back on.</AppText>
            )}
            {cycle?.status === 'active' && (
              <AppText style={styles.subtle}>A package purchase while this cycle is earning joins the cycle and raises the cap by 4 × the new amount.</AppText>
            )}
          </>
        )}
      </View>
    </View>
  );
}

function Activity({ sum, open }: { sum: Q<DashboardSummary>; open: (path: string, title?: string) => void }) {
  const d = sum.data;
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <AppText weight="bold" style={styles.h3}>Recent activity</AppText>
        <LinkText label="All transactions" onPress={() => open('/app/transactions')} />
      </View>
      {!d ? <Bones /> : d.recentActivity.length === 0 ? (
        <EmptyState title="No activity yet" body="Deposits, packages, rewards and withdrawals will appear here." />
      ) : (
        <View style={styles.timeline}>
          {d.recentActivity.map(item => {
            const spec = ACT[item.kind as keyof typeof ACT] || ACT.earning;
            const Icon = spec.Icon;
            const iconBg = { backgroundColor: spec.bg };
            const body = (
              <>
                <View style={[styles.tlIcon, iconBg]}><Icon size={15} color={spec.fg} /></View>
                <View style={styles.flex}>
                  <AppText weight="semibold" numberOfLines={1} style={styles.tlTitle}>{item.title}</AppText>
                  <AppText style={styles.tlTime}>{timeAgo(item.at)} · {formatDate(item.at, true)}</AppText>
                </View>
                <Amount value={item.amount} signed={item.kind !== 'investment'} />
              </>
            );
            return item.link ? (
              <Pressable key={item.id} style={styles.tlRow} onPress={() => open(item.link || '', item.title)}>
                {body}
              </Pressable>
            ) : (
              <View key={item.id} style={styles.tlRow}>{body}</View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function DashboardBody() {
  const { go } = useMemberNav();
  const { user } = useAuth();
  const sum = useQuery(['dashboard'], () => api.dashboard.summary());
  const wallet = useQuery(['wallet', 'summary'], () => api.wallet.summary());
  const team = useQuery(['team', 'overview'], () => api.team.overview());
  const plan = useQuery(['plan'], () => api.plan.get());
  const first = (user?.name || '').split(' ')[0];
  const isNew = !!(sum.data && sum.data.activeInvestment.amount === '0.00' && sum.data.pendingInvestments === 0);
  const open = (path: string, title?: string) => go(path, title || DEST[path]);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    invalidate('investments');
    try {
      await Promise.all([sum.refetch(), wallet.refetch(), team.refetch(), plan.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={(
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.royal} colors={[colors.royal]} />
        )}>
        <View style={styles.welcome}>
          <View style={styles.flex}>
            <View style={styles.kickerRow}>
              <View style={styles.kickerBar} />
              <AppText weight="bold" style={styles.kicker}>{greet()}</AppText>
            </View>
            <View style={styles.helloRow}>
              <AppText weight="bold" style={styles.hello}>Welcome back, </AppText>
              <GradientSerif text={first || ''} size={32} />
            </View>
            <AppText style={styles.welcomeBody}>Here's an overview of your account, packages and network activity.</AppText>
          </View>
          <WelcomeArt />
        </View>

        {sum.error && !sum.data && (
          <View style={styles.card}><ErrorState error={sum.error} onRetry={sum.refetch} /></View>
        )}
        {isNew && (
          <View style={styles.start}>
            <View style={styles.flex}>
              <AppText weight="bold" style={styles.startTitle}>Start with your first package</AppText>
              <AppText style={styles.subtle}>Pick a package. The target is your amount times its multiplier, paid on weekdays.</AppText>
            </View>
            <Button onPress={() => open('/app/investments/new')}>
              <BtnFace icon={<ArrowRight size={16} color={colors.white} />} label="Explore packages" color={colors.white} />
            </Button>
          </View>
        )}

        <WalletCard wallet={wallet} sum={sum} open={open} />
        <Summary sum={sum} team={team} />
        <Rewards sum={sum} open={open} />
        <CycleCard sum={sum} open={open} />
        <Packages open={open} />
        <NetworkProgress team={team} plan={plan} code={user?.referralCode} open={open} />
        <Activity sum={sum} open={open} />

        <View style={styles.cta}>
          <Share2 size={22} color={colors.royal} />
          <AppText weight="bold" style={styles.ctaTitle}>Grow your network</AppText>
          <AppText style={styles.ctaBody}>
            Share your referral link. Each qualifying direct unlocks {plan.data?.levels?.levelsPerQualifyingDirect ?? 2} levels after their first paid package activation.
          </AppText>
          <Button variant="secondary" onPress={() => open('/app/team')}>Open referral program</Button>
          {sum?.data && (
            <AppText style={styles.cap}>
              4X cap {sum.data?.cap?.usedPercent}% used ({formatMoney(sum.data?.cap?.used)} of {formatMoney(sum.data?.cap?.limit)}). The cap is enforced.
            </AppText>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function WelcomeArt() {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 3000,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
        useNativeDriver: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const radius = pulse.interpolate({ inputRange: [0, 1], outputRange: [13, 31.2] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] });
  return (
    <Svg width={132} height={66} viewBox="0 0 180 90">
      <Path d="M90 45 L30 20 M90 45 L40 72 M90 45 L150 22 M90 45 L146 70 M30 20 L8 40 M150 22 L174 44" stroke="#b8cdf0" strokeWidth="1.2" />
      <Circle cx="30" cy="20" r="6" fill="#fff" stroke="#1854C7" strokeWidth="1.8" />
      <Circle cx="40" cy="72" r="5" fill="#fff" stroke="#1854C7" strokeWidth="1.8" />
      <Circle cx="150" cy="22" r="5" fill="#fff" stroke="#1854C7" strokeWidth="1.8" />
      <Circle cx="146" cy="70" r="6" fill="#fff" stroke="#1854C7" strokeWidth="1.8" />
      <Circle cx="8" cy="40" r="3.5" fill="#fff" stroke="#1854C7" strokeWidth="1.8" />
      <Circle cx="174" cy="44" r="3.5" fill="#fff" stroke="#1854C7" strokeWidth="1.8" />
      <AnimatedCircle cx={90} cy={45} r={radius} fill="none" stroke="#73C9FF" strokeWidth={2} opacity={opacity} />
      <Circle cx="90" cy="45" r="13" fill="#1854C7" />
    </Svg>
  );
}

export function DashboardScreen() {
  return (
    <PrivacyProvider>
      <DashboardBody />
    </PrivacyProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 18, gap: 22, paddingBottom: 36 },
  flex: { flex: 1, minWidth: 0 },
  welcome: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kicker: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  helloRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 10 },
  hello: { fontSize: 30, letterSpacing: -1, color: colors.ink },
  welcomeBody: { marginTop: 6, color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  pad: { padding: 20 },
  h3: { fontSize: 17, letterSpacing: -0.3, color: colors.ink },
  metric: { fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.subtle },
  subtle: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  link: { color: colors.royal, fontSize: 14 },
  between: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 },
  start: { flexDirection: 'column', gap: 14, padding: 18, borderRadius: 20, backgroundColor: '#eef4ff', borderWidth: 1, borderColor: '#dfe9fb' },
  startTitle: { color: colors.ink, fontSize: 16, marginBottom: 4 },
  wallet: {
    borderRadius: 24,
    padding: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  waves: { position: 'absolute', right: 0, bottom: 0, width: '70%', height: '100%', opacity: 0.55 },
  walletTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  balance: { marginTop: 8 },
  balanceText: { fontSize: 36, letterSpacing: -1.4, color: colors.ink },
  unavail: { fontSize: 20, color: '#be123c' },
  walletErr: { marginTop: 6, color: colors.danger, fontSize: 13 },
  split: { flexDirection: 'row', gap: 3, height: 10, marginTop: 22, borderRadius: 999, overflow: 'hidden' },
  splitAvail: { backgroundColor: colors.royal, borderRadius: 4, minWidth: 4 },
  splitHold: { backgroundColor: '#f5b84a', borderRadius: 4, minWidth: 4 },
  cats: { marginTop: 8 },
  cat: { paddingVertical: 12 },
  catLine: { borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  swatch: { width: 10, height: 10, borderRadius: 3, position: 'absolute', left: 0, top: 16 },
  catLabel: { marginLeft: 18, color: colors.muted, fontSize: 13 },
  catValue: { marginLeft: 18, marginTop: 2 },
  catHint: { marginLeft: 18, color: colors.subtle, fontSize: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  action: { flexGrow: 1, flexBasis: '46%' },
  actionFull: { width: '100%' },
  sumHero: { padding: 20, backgroundColor: '#eef4ff', borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  sumBig: { marginVertical: 6 },
  sumBigText: { fontSize: 30, letterSpacing: -1, color: colors.ink },
  sumList: { paddingHorizontal: 20, paddingBottom: 8 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 12 },
  sumBorder: { borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: colors.border },
  sumLabel: { color: colors.muted, fontSize: 14, flex: 1 },
  sumRight: { alignItems: 'flex-end' },
  sumValue: { color: colors.ink, fontSize: 15 },
  sumHint: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  rwTotal: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 16, marginBottom: 6 },
  rwTotalText: { fontSize: 26, letterSpacing: -0.8, color: colors.ink },
  types: { padding: 20, backgroundColor: '#fcfdff', borderTopWidth: 1, borderTopColor: '#eef1f6' },
  typeList: { marginTop: 14, gap: 14 },
  typeRow: { gap: 6 },
  typeName: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  typeLabel: { color: colors.text, fontSize: 14 },
  typeTrack: { height: 6, borderRadius: 99, backgroundColor: '#edf0f5', overflow: 'hidden' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18 },
  pkList: { paddingHorizontal: 8, paddingBottom: 8 },
  pkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16 },
  pkIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', borderWidth: 1, borderColor: '#dfe9fb' },
  pkMeta: { color: colors.subtle, fontSize: 12, marginTop: 4, lineHeight: 18 },
  netNum: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  netBar: { flexDirection: 'row', gap: 3 },
  netTick: { flex: 1, height: 12, borderRadius: 3, backgroundColor: '#e6ecf5' },
  netTickOn: { backgroundColor: colors.royal },
  kv: { marginTop: 14, gap: 10 },
  kvRow: { gap: 2 },
  kvLabel: { color: colors.muted, fontSize: 13 },
  kvValue: { color: colors.ink, fontSize: 14 },
  netLink: { marginTop: 14, padding: 12, borderRadius: 14, backgroundColor: '#f7f9fc', borderWidth: 1, borderColor: colors.border, gap: 10 },
  mono: { color: colors.text, fontSize: 13 },
  timeline: { paddingHorizontal: 8, paddingBottom: 8 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14 },
  tlIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  tlTitle: { color: colors.ink, fontSize: 14 },
  tlTime: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  cta: { padding: 24, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, gap: 8 },
  ctaTitle: { fontSize: 20, letterSpacing: -0.4, color: colors.ink, marginTop: 4 },
  ctaBody: { color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 8 },
  cap: { color: colors.muted, fontSize: 12, marginTop: 8, lineHeight: 18 },
  cycleStatus: { marginTop: 4, fontSize: 18, color: colors.ink },
  cycleTrack: { height: 8, borderRadius: 99, backgroundColor: '#edf0f5', overflow: 'hidden', marginTop: 14 },
  cycleFill: { height: 8, borderRadius: 99, backgroundColor: colors.royal },
  cycleNote: { color: colors.ink, fontSize: 13, lineHeight: 18, marginTop: 8 },
  cycleBadge: { backgroundColor: colors.successSoft, borderColor: '#c6f2d6' },
  cycleBadgeText: { color: colors.success, fontSize: 12 },
  state: { alignItems: 'center', padding: 22, gap: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
  stateTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  btnLight: { color: colors.white, fontSize: 14.5 },
  btnDark: { color: colors.ink, fontSize: 14.5 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12 },
  amberBadge: { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder },
  badgeAmber: { color: colors.warning, fontSize: 11 },
  stateIconDanger: { backgroundColor: colors.dangerSoft },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
  boneBalance: { width: 180, height: 40 },
  boneCapital: { width: 140, height: 34 },
  boneChart: { height: 220, marginTop: 16, width: '100%' },
});
