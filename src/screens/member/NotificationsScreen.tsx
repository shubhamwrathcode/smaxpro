import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertCircle, Bell, CheckCheck, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { CategoryIcon } from '../../components/CategoryIcon';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { timeAgo, titleCase } from '../../lib/format';
import { invalidate, useQuery } from '../../lib/useQuery';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { NotificationItem } from '../../services/member';
import { colors } from '../../theme/colors';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'earnings', label: 'Rewards' },
  { key: 'withdrawals', label: 'Transactions' },
  { key: 'investments', label: 'Packages' },
  { key: 'team', label: 'Referrals' },
  { key: 'system', label: 'Announcements' },
];

function groupBy(items: NotificationItem[]) {
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const weekAgo = startToday.getTime() - 6 * 86400000;
  const groups: [string, NotificationItem[]][] = [['Today', []], ['This week', []], ['Earlier', []]];
  items.forEach(item => {
    const time = new Date(item.createdAt).getTime();
    groups[time >= startToday.getTime() ? 0 : time >= weekAgo ? 1 : 2][1].push(item);
  });
  return groups.filter(([, list]) => list.length);
}

export function NotificationsScreen() {
  const [page, setPage] = useState(1);
  const [cat, setCat] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useQuery(['notifications', 'list', page], () => api.notifications.list({ page }));
  const data = q.data;
  const showMarkAll = !!data && data.unread > 0;

  async function markRead(id: string) {
    setBusy(id);
    try {
      await api.notifications.markRead(id);
      invalidate('notifications');
    } finally {
      setBusy(null);
    }
  }

  async function markAll() {
    setBusy('all');
    try {
      await api.notifications.markAllRead();
      invalidate('notifications');
    } finally {
      setBusy(null);
    }
  }

  const visible = data ? (cat === 'all' ? data.items : data.items.filter(item => item.category === cat)) : [];
  const emptyCategory = !!data && data.items.length > 0 && cat !== 'all' && !data.items.some(item => item.category === cat);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View accessibilityLabel="Notification centre" style={styles.hero}>
        {!showMarkAll && (
          <>
            <View pointerEvents="none" style={styles.glow} />
            <HeroRings />
            <HeroArt />
          </>
        )}
        <View style={showMarkAll ? undefined : styles.heroCopy}>
          <View style={styles.kickerRow}>
            <View style={styles.kickerBar} />
            <Bell size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kicker}>Account</AppText>
          </View>
          <AppText weight="bold" style={styles.heroTitle}>
            Notification <AppText serif style={styles.heroAccent}>centre</AppText>
          </AppText>
          <AppText style={styles.heroDesc}>Updates about your account, earnings, team and withdrawals.</AppText>
        </View>
        {showMarkAll && (
          <Button variant="secondary" loading={busy === 'all'} onPress={markAll}>
            <CheckCheck size={16} color={colors.ink} />
            <AppText weight="semibold" style={styles.btnInk}>Mark all as read</AppText>
          </Button>
        )}
        {!!data && (
          <View style={styles.stats}>
            <Stat edge label="Unread" value={String(data.unread)} />
            <Stat label="Total" value={String(data.total)} />
          </View>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segWrap}>
        <View accessibilityLabel="Notification category" style={styles.seg}>
          {FILTERS.map(item => {
            const on = cat === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setCat(item.key)}
                style={on ? styles.segOn : styles.segOff}
              >
                <AppText weight="semibold" style={on ? styles.segTextOn : styles.segText}>{item.label}</AppText>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.card}>
        {q.loading && !data ? <Bones /> : q.error && !data ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : !data || data.items.length === 0 ? (
          <Empty title="No notifications" body="You're all caught up." />
        ) : (
          <>
            <View accessibilityLiveRegion="polite">
              {emptyCategory && <Empty title="Nothing in this category" body="Notifications of this type on this page will appear here." />}
              {groupBy(visible).map(([group, items]) => (
                <View key={group} accessibilityLabel={group}>
                  <AppText weight="bold" style={styles.group}>{group}</AppText>
                  {items.map(item => (
                    <View key={item.id} style={[styles.item, !item.read && styles.unread]}>
                      <CategoryIcon category={item.category} box={40} size={18} />
                      <View style={styles.itemBody}>
                        <View style={styles.titleRow}>
                          <AppText weight="bold" style={styles.itemTitle}>{item.title}</AppText>
                          <View style={styles.badge}>
                            <AppText weight="semibold" style={styles.badgeText}>{titleCase(item.category)}</AppText>
                          </View>
                        </View>
                        <AppText style={styles.itemText}>{item.body}</AppText>
                        <AppText style={styles.time}>{timeAgo(item.createdAt)}</AppText>
                      </View>
                      {!item.read && (
                        <Button
                          variant="secondary"
                          loading={busy === item.id}
                          onPress={() => markRead(item.id)}
                        >
                          <AppText weight="semibold" style={styles.btnInk}>Mark read</AppText>
                        </Button>
                      )}
                    </View>
                  ))}
                </View>
              ))}
            </View>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </View>
    </ScrollView>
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

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><Bell size={22} color={colors.royal} /></View>
      <AppText weight="bold" style={styles.emptyTitle}>{title}</AppText>
      <AppText style={styles.emptyBody}>{body}</AppText>
    </View>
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
          <RefreshCw size={14} color={colors.ink} />
          <AppText weight="semibold" style={styles.btnInk}>Try again</AppText>
        </Button>
      )}
    </View>
  );
}

function HeroArt() {
  return (
    <Svg width={132} height={92} viewBox="0 0 132 92" style={styles.art} pointerEvents="none">
      <Line x1="66" y1="20" x2="26" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="66" y1="20" x2="66" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="66" y1="20" x2="106" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="26" y1="62" x2="12" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="26" y1="62" x2="40" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="106" y1="62" x2="120" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
      <Circle cx="66" cy="20" r="8" fill="#1854C7" />
      <Circle cx="26" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="66" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="106" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="12" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="40" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="120" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
    </Svg>
  );
}

function HeroRings() {
  return (
    <Svg width={240} height={200} style={styles.rings} pointerEvents="none">
      {[36, 58, 80, 102, 124, 146, 168].map(radius => (
        <Circle key={radius} cx={210} cy={28} r={radius} fill="none" stroke="rgba(24,84,199,0.09)" strokeWidth={1} />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 32 },
  hero: {
    padding: 20,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    gap: 14,
  },
  glow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    right: -60,
    top: -90,
    backgroundColor: 'rgba(115, 201, 255, 0.22)',
  },
  rings: { position: 'absolute', right: -36, top: -36 },
  art: { position: 'absolute', right: 12, top: 16, opacity: 0.95 },
  heroCopy: { paddingRight: 108 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kicker: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  heroTitle: { marginTop: 12, fontSize: 32, letterSpacing: -1, color: colors.ink },
  heroAccent: { fontSize: 34, color: colors.royal },
  heroDesc: { marginTop: 6, color: colors.muted, fontSize: 15, lineHeight: 22 },
  btnInk: { color: colors.ink, fontSize: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: '#eef1f6', paddingTop: 4 },
  stat: { width: '50%', paddingTop: 10, paddingLeft: 16, paddingBottom: 4, gap: 2 },
  statEdge: { width: '50%', paddingTop: 10, paddingRight: 8, paddingBottom: 4, gap: 2, borderRightWidth: 1, borderRightColor: '#eef1f6' },
  statLabel: { color: colors.subtle, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  statValue: { color: colors.ink, fontSize: 22, letterSpacing: -0.4 },
  segWrap: { alignItems: 'center' },
  seg: { flexDirection: 'row', gap: 2, padding: 4, borderRadius: 999, backgroundColor: '#f2f5fa' },
  segOn: { borderRadius: 999, backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 7 },
  segOff: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  segTextOn: { color: colors.ink, fontSize: 13 },
  segText: { color: colors.muted, fontSize: 13 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  group: {
    color: colors.subtle,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    backgroundColor: '#f7f9fc',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  item: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eef0f5',
  },
  unread: { borderLeftWidth: 3, borderLeftColor: colors.royal, backgroundColor: '#fafbff' },
  itemBody: { flex: 1, minWidth: 160, gap: 2 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  itemTitle: { color: colors.ink, fontSize: 14, flexShrink: 1 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  badgeText: { color: '#475569', fontSize: 12 },
  itemText: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  time: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  empty: { alignItems: 'center', padding: 28, gap: 6 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff', marginBottom: 4 },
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
