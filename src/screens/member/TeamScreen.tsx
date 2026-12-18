import { useId, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import qrcode from 'qrcode-generator';
import {
  ArrowRight, BadgeCheck, ChevronLeft, ChevronRight, Layers, Network, Share2, UserPlus, Users,
} from 'lucide-react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Amount, PrivacyProvider } from '../../components/portal';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { Button } from '../../components/ui/Button';
import { config } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/format';
import { useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { DashboardSummary, DirectReferral, TeamOverview } from '../../services/member';
import { colors } from '../../theme/colors';

const NOTE = 'A direct counts once after their first successful paid package activation. Each qualifying direct unlocks 2 levels. Level income pays only within both your unlock and the admin distribution depth.';

const NET_LINES: [number, number, number, number][] = [
  [300, 180, 150, 90], [300, 180, 460, 80], [300, 180, 140, 280], [300, 180, 470, 270],
  [150, 90, 60, 60], [150, 90, 90, 160], [460, 80, 560, 50], [460, 80, 540, 150],
  [140, 280, 50, 320], [470, 270, 570, 320],
];
const NET_NODES: [number, number, number][] = [
  [150, 90, 9], [460, 80, 9], [140, 280, 9], [470, 270, 9],
  [60, 60, 6], [90, 160, 6], [560, 50, 6], [540, 150, 6], [50, 320, 6], [570, 320, 6],
];

export function TeamScreen() {
  return (
    <PrivacyProvider>
      <TeamBody />
    </PrivacyProvider>
  );
}

function TeamBody() {
  const { user } = useAuth();
  const { go } = useMemberNav();
  const [page, setPage] = useState(1);
  const overview = useQuery(['team', 'overview'], () => api.team.overview());
  const dash = useQuery(['dashboard'], () => api.dashboard.summary());
  const directs = useQuery(['team', 'directs', page], () => api.team.directs({ page }));
  const link = `${config.webOrigin}/register?ref=${encodeURIComponent(user?.referralCode || '')}`;
  const o = overview.data;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <NetArt />
        <View style={styles.copy}>
          <View style={styles.kicker}>
            <View style={styles.kickerBar} />
            <Share2 size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kickerText}>Referral program</AppText>
          </View>
          <View style={styles.titleRow}>
            <AppText weight="extrabold" style={styles.h1}>Great things </AppText>
            <GradientSerif text="grow together." size={34} />
          </View>
          <AppText style={styles.lead}>Invite people with your personal link. Anyone who signs up with it joins your network, and your code is filled in for them automatically.</AppText>
        </View>
        <View style={styles.codeCard}>
          <View style={styles.codeTop}>
            <AppText weight="semibold" style={styles.metricLabel}>Your referral code</AppText>
            <Badge label="Active" tone="green" />
          </View>
          <View style={styles.codeRow}>
            <AppText weight="extrabold" style={styles.code}>{user?.referralCode}</AppText>
            <ReferralQr value={link} />
          </View>
          <AppText selectable style={styles.linkBox}>{link}</AppText>
          <LinkActions link={link} />
          {!!user?.sponsor?.name && <AppText style={styles.sponsor}>Your sponsor: {user.sponsor.name}</AppText>}
        </View>
      </View>

      <View style={styles.metrics}>
        <Metric edge icon={<UserPlus size={18} color={colors.royal} />} label="Direct referrals" value={o ? String(o.directReferrals) : '—'} hint="People who joined with your code" />
        <Metric icon={<BadgeCheck size={18} color={colors.royal} />} label="Qualifying directs" value={o ? String(o.qualifyingReferrals) : '—'} hint="First paid package activation · counted once" />
        <Metric edge icon={<Users size={18} color={colors.royal} />} label="Total network members" value={o ? String(o.teamSize) : '—'} hint="Everyone below you, all levels" />
        <Metric icon={<Layers size={18} color={colors.royal} />} label="Payable levels" value={o ? `${o.payableLevels ?? o.unlockedLevels} / ${o.maxLevels}` : '—'} hint={levelHint(o)} />
        <Metric icon={<Share2 size={18} color={colors.royal} />} label="Referral commissions" valueNode={commission(dash.data)} hint="Credited, net" wide />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <AppText weight="extrabold" style={styles.h3}>Direct referrals</AppText>
          <Pressable onPress={() => go('/app/network')}><AppText weight="semibold" style={styles.link}>Open network explorer</AppText></Pressable>
        </View>
        {directs.loading && !directs.data ? (
          <View style={styles.loading}><ActivityIndicator color={colors.royal} /></View>
        ) : directs.error ? (
          <View style={styles.pad}>
            <Alert tone="danger">{errorMessage(directs.error)}</Alert>
            <Button variant="secondary" onPress={directs.refetch}>Try again</Button>
          </View>
        ) : !directs.data?.items.length ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Users size={22} color={colors.royal} /></View>
            <AppText weight="bold" style={styles.emptyTitle}>No referrals yet</AppText>
            <AppText style={styles.emptyBody}>Share your link. People who sign up with it appear here.</AppText>
          </View>
        ) : (
          <>
            {directs.data.items.map(person => <DirectRow key={person.id} person={person} />)}
            <Pagination page={directs.data.page} pageSize={directs.data.pageSize} total={directs.data.total} onChange={setPage} />
          </>
        )}
      </View>

      <Tile icon={<Network size={22} color={colors.royal} />} title="My network" body="Explore your full sponsor tree, level by level." onPress={() => go('/app/network')} />
      <Tile icon={<Layers size={22} color={colors.royal} />} title="Level overview" body="See which levels are unlocked and what unlocks the next." onPress={() => go('/app/team/levels')} />
      <View style={styles.note}><AppText style={styles.noteText}>{o?.qualificationNote || NOTE}</AppText></View>
    </ScrollView>
  );
}

function levelHint(o?: TeamOverview) {
  if (!o) return '2 per qualifying direct';
  return `${o.levelsPerQualifyingDirect ?? 2} per qualifying · depth ${o.distributionDepth ?? o.maxLevels}`;
}

function commission(data?: DashboardSummary) {
  const net = data?.earningsByType.find(row => row.type === 'direct')?.net;
  if (!data) return <AppText weight="extrabold" style={styles.metricValue}>—</AppText>;
  return net ? <Amount value={net} weight="extrabold" style={styles.metricValue} /> : <AppText weight="extrabold" style={styles.metricValue}>—</AppText>;
}

function LinkActions({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      const result = await Share.share({ message: link });
      if (result.action !== Share.sharedAction) return;
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  async function share() {
    try {
      await Share.share({ title: 'Join my network', message: `Sign up with my referral link\n${link}` });
    } catch {
      /* cancelled */
    }
  }
  return (
    <View style={styles.actions}>
      <Button onPress={copy} style={styles.actionBtn}>{copied ? 'Link copied' : 'Copy link'}</Button>
      <Button variant="secondary" onPress={share} style={styles.actionBtn}>
        <Share2 size={16} color={colors.ink} />
        <AppText weight="semibold" style={styles.btnInk}>Share</AppText>
      </Button>
    </View>
  );
}

function ReferralQr({ value }: { value: string }) {
  const path = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const cell = 104 / count;
    let d = '';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) d += `M${col * cell} ${row * cell}h${cell}v${cell}h-${cell}z`;
      }
    }
    return d;
  }, [value]);
  return (
    <View style={styles.qrBox}>
      <Svg width={104} height={104}><Path d={path} fill="#102244" /></Svg>
    </View>
  );
}

function Metric({ icon, label, value, valueNode, hint, wide, edge }: { icon: ReactNode; label: string; value?: string; valueNode?: ReactNode; hint: string; wide?: boolean; edge?: boolean }) {
  const box = wide ? styles.metricWide : edge ? styles.metricEdge : styles.metric;
  return (
    <View style={box}>
      {icon}
      <AppText weight="semibold" style={styles.metricName}>{label}</AppText>
      {valueNode || <AppText weight="extrabold" style={styles.metricValue}>{value}</AppText>}
      <AppText style={styles.metricHint}>{hint}</AppText>
    </View>
  );
}

function DirectRow({ person }: { person: DirectReferral }) {
  const side = person.leg === 'left' ? 'Left' : 'Right';
  return (
    <View style={styles.person}>
      <Avatar name={person.name} on={!!person.qualifying} />
      <View style={styles.flex}>
        <View style={styles.personName}>
          <AppText weight="bold" style={styles.name}>{person.name}</AppText>
          <Badge label={person.qualifying ? 'Qualifying' : 'Not qualifying'} tone={person.qualifying ? 'green' : 'gray'} />
        </View>
        <AppText style={styles.personMeta}>Joined {formatDate(person.joinedAt)} · {side} side · {person.teamSize ?? 0} in team</AppText>
      </View>
      <Amount value={person.activeInvestment} weight="bold" style={styles.personAmt} />
    </View>
  );
}

function Avatar({ name, on }: { name: string; on: boolean }) {
  const initials = name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
  const gradId = `av-${useId().replace(/:/g, '')}`;
  const stops = on
    ? [['0', '#102244'], ['0.6', '#1854C7'], ['1', '#73C9FF']]
    : [['0', '#94a3b8'], ['1', '#cbd5e1']];
  return (
    <View style={styles.av}>
      <Svg width={36} height={36}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            {stops.map(([offset, color]) => <Stop key={offset} offset={offset} stopColor={color} />)}
          </LinearGradient>
        </Defs>
        <Rect width={36} height={36} rx={12} fill={`url(#${gradId})`} />
      </Svg>
      <AppText weight="extrabold" style={styles.avText}>{initials}</AppText>
      <View style={on ? styles.avDotOn : styles.avDotOff} />
    </View>
  );
}

function Badge({ label, tone }: { label: string; tone: 'green' | 'gray' }) {
  const box = tone === 'green' ? styles.badgeOn : styles.badgeOff;
  const text = tone === 'green' ? styles.badgeOnText : styles.badgeOffText;
  return (
    <View style={[styles.badge, box]}>
      <AppText weight="semibold" style={[styles.badgeText, text]}>{label}</AppText>
    </View>
  );
}

function Tile({ icon, title, body, onPress }: { icon: ReactNode; title: string; body: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.tile}>
      {icon}
      <View style={styles.flex}>
        <AppText weight="bold" style={styles.tileTitle}>{title}</AppText>
        <AppText style={styles.tileBody}>{body}</AppText>
      </View>
      <ArrowRight size={18} color={colors.subtle} />
    </Pressable>
  );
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

function NetArt() {
  return (
    <Svg width={280} height={180} viewBox="0 0 600 360" style={styles.net} pointerEvents="none">
      {NET_LINES.map(([x1, y1, x2, y2], index) => <Line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9cb8ea" strokeWidth={1.2} />)}
      {NET_NODES.map(([cx, cy, r], index) => <Circle key={index} cx={cx} cy={cy} r={r} fill="#fff" stroke="#1854C7" strokeWidth={1.8} />)}
      <Circle cx={300} cy={180} r={16} fill="#1854C7" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 28 },
  flex: { flex: 1, minWidth: 0 },
  hero: { borderRadius: 26, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 16, overflow: 'hidden' },
  net: { position: 'absolute', right: -20, top: 8, opacity: 0.28 },
  copy: { gap: 8 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  codeCard: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: 'rgba(255,255,255,0.92)', padding: 16, gap: 12 },
  codeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metricLabel: { color: colors.subtle, fontSize: 12 },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  code: { flex: 1, color: colors.ink, fontSize: 22, letterSpacing: 2 },
  qrBox: { padding: 8, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  linkBox: { color: colors.ink, fontSize: 12, lineHeight: 18, backgroundColor: '#f7f9fc', borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10 },
  actions: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1 },
  btnInk: { color: colors.ink, fontSize: 14 },
  sponsor: { color: colors.muted, fontSize: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  metric: { width: '50%', padding: 16, gap: 4, borderBottomWidth: 1, borderBottomColor: '#e7eaf1' },
  metricEdge: { width: '50%', padding: 16, gap: 4, borderBottomWidth: 1, borderBottomColor: '#e7eaf1', borderRightWidth: 1, borderRightColor: '#e7eaf1' },
  metricWide: { width: '100%', padding: 16, gap: 4 },
  metricName: { color: colors.muted, fontSize: 12, marginTop: 4 },
  metricValue: { color: colors.ink, fontSize: 22, letterSpacing: -0.4 },
  metricHint: { color: colors.subtle, fontSize: 11, lineHeight: 15 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  h3: { color: colors.ink, fontSize: 16, flex: 1 },
  link: { color: colors.royal, fontSize: 13 },
  pad: { padding: 16, gap: 10 },
  loading: { padding: 28, alignItems: 'center' },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  personName: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  name: { color: colors.ink, fontSize: 14 },
  personMeta: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  personAmt: { fontSize: 13 },
  av: { width: 36, height: 36 },
  avText: { position: 'absolute', left: 0, right: 0, top: 9, textAlign: 'center', color: colors.white, fontSize: 11 },
  avDotOn: { position: 'absolute', right: -2, bottom: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#16a34a', borderWidth: 2, borderColor: colors.white },
  avDotOff: { position: 'absolute', right: -2, bottom: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#cbd5e1', borderWidth: 2, borderColor: colors.white },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 11 },
  badgeOn: { backgroundColor: colors.successSoft },
  badgeOnText: { color: colors.success },
  badgeOff: { backgroundColor: '#f4f6f8' },
  badgeOffText: { color: colors.muted },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  pagerMeta: { flex: 1, color: colors.muted, fontSize: 13 },
  pagerBtns: { flexDirection: 'row', gap: 6 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  tileTitle: { color: colors.ink, fontSize: 15 },
  tileBody: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  note: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 16 },
  noteText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});
