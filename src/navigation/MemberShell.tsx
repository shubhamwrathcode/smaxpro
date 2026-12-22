import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { ChevronDown, LogOut, Menu } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Brand } from '../components/Brand';
import { AppText } from '../components/ui/AppText';
import { Button, PortalButtons } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useQuery } from '../lib/useQuery';
import { DashboardScreen } from '../screens/member/DashboardScreen.tsx';
import { DepositHistoryScreen } from '../screens/member/DepositHistoryScreen.tsx';
import { DepositScreen } from '../screens/member/DepositScreen.tsx';
import { EarningsScreen } from '../screens/member/EarningsScreen.tsx';
import { InvestmentDetailScreen } from '../screens/member/InvestmentDetailScreen.tsx';
import { InvestmentsScreen } from '../screens/member/InvestmentsScreen.tsx';
import { LevelsScreen } from '../screens/member/LevelsScreen.tsx';
import { NetworkScreen } from '../screens/member/NetworkScreen.tsx';
import { NotificationsScreen } from '../screens/member/NotificationsScreen.tsx';
import { RankScreen } from '../screens/member/RankScreen.tsx';
import { SecurityScreen } from '../screens/member/SecurityScreen.tsx';
import { SettingsScreen } from '../screens/member/SettingsScreen.tsx';
import { SupportScreen } from '../screens/member/SupportScreen.tsx';
import { NewInvestmentScreen } from '../screens/member/NewInvestmentScreen.tsx';
import { NewWithdrawalScreen } from '../screens/member/NewWithdrawalScreen.tsx';
import { MemberSection } from '../screens/member/MemberSoonScreen.tsx';
import { TeamScreen } from '../screens/member/TeamScreen.tsx';
import { TransferScreen } from '../screens/member/TransferScreen.tsx';
import { TransactionsScreen } from '../screens/member/TransactionsScreen.tsx';
import { WalletScreen } from '../screens/member/WalletScreen.tsx';
import { WithdrawalDetailScreen } from '../screens/member/WithdrawalDetailScreen.tsx';
import { WithdrawalsScreen } from '../screens/member/WithdrawalsScreen.tsx';
import { api } from '../services';
import { colors } from '../theme/colors';
import { BOTTOM, NAV, currentItem, isActive } from './memberMenu';
import { MemberNavProvider, useMemberNav } from './memberNav';

const DRAWER_W = 300;

function investmentId(path: string) {
  const match = path.match(/^\/app\/investments\/([^/]+)$/);
  if (!match || match[1] === 'new') return '';
  return decodeURIComponent(match[1]);
}

function withdrawalId(path: string) {
  const match = path.match(/^\/app\/withdrawals\/([^/]+)$/);
  if (!match || match[1] === 'new') return '';
  return decodeURIComponent(match[1]);
}

function backTarget(path: string) {
  if (/^\/app\/investments\/(?!new$)[^/]+$/.test(path)) return '/app/investments';
  if (/^\/app\/withdrawals\/(?!new$)[^/]+$/.test(path) || path === '/app/withdrawals/new') return '/app/withdrawals';
  if (path.startsWith('/app/support/')) return '/app/support';
  if (path === '/app/deposit/history') return '/app/deposit';
  return '/app/dashboard';
}

function screenTitle(path: string, current: ReturnType<typeof currentItem>, customTitle?: string) {
  if (path === '/app/support/risk') return 'Risk Disclosure';
  if (path === '/app/support/terms') return 'Terms';
  if (path === '/app/support/privacy') return 'Privacy';
  if (current) return current.item.detail && path !== current.item.to ? current.item.detail : current.item.label;
  return customTitle || 'Details';
}

export function MemberShell() {
  return (
    <MemberNavProvider>
      <MemberFrame />
    </MemberNavProvider>
  );
}

function MemberFrame() {
  const { path, customTitle, menuOpen, setMenuOpen, go } = useMemberNav();
  const { user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerW = Math.min(DRAWER_W, Math.round(width * 0.86));
  const unreadQ = useQuery(['notifications', 'unread'], () =>
    api.notifications.unreadCount(),
  );
  const unread = unreadQ.data?.unread ?? 0;
  const current = currentItem(path);
  const title = screenTitle(path, current, customTitle);
  const slide = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (menuOpen) setShown(true);
    const anim = Animated.timing(slide, {
      toValue: menuOpen ? 1 : 0,
      duration: 280,
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished && !menuOpen) setShown(false);
    });
    return () => anim.stop();
  }, [menuOpen, slide]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirmLogout) {
        if (!signingOut) setConfirmLogout(false);
        return true;
      }
      if (menuOpen) {
        setMenuOpen(false);
        return true;
      }
      if (path !== '/app/dashboard') {
        go(backTarget(path));
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [confirmLogout, signingOut, menuOpen, path, go, setMenuOpen]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
      setConfirmLogout(false);
    }
  }

  const initials = (user?.name || '?')
    .split(' ')
    .map(part => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const packageId = investmentId(path);
  const withdrawal = withdrawalId(path);

  return (
    <PortalButtons>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            onPress={() => setMenuOpen(true)}
            style={styles.burger}
          >
            <Menu size={18} color={colors.ink} />
          </Pressable>
          <View style={styles.titleBlock}>
            <AppText weight="bold" numberOfLines={1} style={styles.title}>
              {title}
            </AppText>
          </View>
        </View>

        <View style={styles.body}>
          {path === '/app/dashboard' ? (
            <DashboardScreen />
          ) : path === '/app/wallet' ? (
            <WalletScreen />
          ) : path === '/app/investments/new' ? (
            <NewInvestmentScreen />
          ) : path === '/app/investments' ? (
            <InvestmentsScreen />
          ) : packageId ? (
            <InvestmentDetailScreen id={packageId} />
          ) : path === '/app/team' ? (
            <TeamScreen />
          ) : path === '/app/team/levels' ? (
            <LevelsScreen />
          ) : path === '/app/team/rank' ? (
            <RankScreen />
          ) : path === '/app/network' ? (
            <NetworkScreen />
          ) : path === '/app/earnings' ? (
            <EarningsScreen />
          ) : path === '/app/transactions' ? (
            <TransactionsScreen />
          ) : path === '/app/deposit/history' ? (
            <DepositHistoryScreen />
          ) : path === '/app/deposit' ? (
            <DepositScreen />
          ) : path === '/app/transfer' ? (
            <TransferScreen />
          ) : path === '/app/withdrawals' ? (
            <WithdrawalsScreen />
          ) : path === '/app/withdrawals/new' ? (
            <NewWithdrawalScreen />
          ) : withdrawal ? (
            <WithdrawalDetailScreen id={withdrawal} />
          ) : path === '/app/settings' ? (
            <SettingsScreen />
          ) : path === '/app/security' ? (
            <SecurityScreen />
          ) : path === '/app/notifications' ? (
            <NotificationsScreen />
          ) : path === '/app/support' || path.startsWith('/app/support/') ? (
            <SupportScreen />
          ) : (
            <MemberSection title={title || 'Details'} />
          )}
        </View>

        <View
          style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 8) }]}
        >
          {BOTTOM.map(item => {
            const active = isActive(item, path);
            const Icon = item.icon;
            return (
              <Pressable
                key={item.to}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => go(item.to)}
                style={styles.tab}
              >
                {active && <View style={styles.tabPill} />}
                <Icon size={20} color={active ? colors.royal : '#8a95ad'} />
                <AppText
                  weight="bold"
                  style={active ? styles.tabOn : styles.tabOff}
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.overlay} pointerEvents={shown ? 'auto' : 'none'}>
          <Pressable
            accessibilityLabel="Close menu"
            style={StyleSheet.absoluteFill}
            onPress={() => setMenuOpen(false)}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                styles.scrim,
                { opacity: slide },
              ]}
            />
          </Pressable>
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.drawer,
              {
                width: drawerW,
                transform: [
                  {
                    translateX: slide.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-drawerW, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View pointerEvents="none" style={styles.glow} />
            <View style={styles.drawerHead}>
              <Brand height={34} />
            </View>
            <DrawerNav path={path} unread={unread} onSelect={go} />
            <View
              style={[
                styles.drawerFoot,
                { paddingBottom: Math.max(insets.bottom, 12) },
              ]}
            >
              <View style={styles.me}>
                <Avatar initials={initials} />
                <View style={styles.meText}>
                  <AppText
                    weight="bold"
                    numberOfLines={1}
                    style={styles.meName}
                  >
                    {user?.name}
                  </AppText>
                  <AppText numberOfLines={1} style={styles.meId}>
                    User ID · {user?.referralCode}
                  </AppText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign out"
                  onPress={() => setConfirmLogout(true)}
                  style={styles.signOut}
                >
                  <LogOut size={17} color={colors.muted} />
                </Pressable>
              </View>
            </View>
          </Animated.View>
        </View>
      </SafeAreaView>
      <Modal
        visible={confirmLogout}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!signingOut) setConfirmLogout(false);
        }}
      >
        <View style={styles.logoutScrim}>
          <Pressable
            accessibilityLabel="Cancel sign out"
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!signingOut) setConfirmLogout(false);
            }}
          />
          <View style={styles.logoutCard}>
            <View style={styles.logoutIcon}>
              <LogOut size={20} color={colors.royal} />
            </View>
            <AppText weight="bold" style={styles.logoutTitle}>Sign out?</AppText>
            <AppText style={styles.logoutBody}>Are you sure you want to log out?</AppText>
            <View style={styles.logoutActions}>
              <Button
                variant="secondary"
                disabled={signingOut}
                onPress={() => setConfirmLogout(false)}
                style={styles.logoutAction}
              >
                Cancel
              </Button>
              <Button loading={signingOut} onPress={signOut} style={styles.logoutAction}>
                Log out
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </PortalButtons>
  );
}

function DrawerNav({
  path,
  unread,
  onSelect,
}: {
  path: string;
  unread: number;
  onSelect: (path: string) => void;
}) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  return (
    <ScrollView
      style={styles.nav}
      contentContainerStyle={styles.navContent}
      showsVerticalScrollIndicator={false}
    >
      {NAV.map(group => {
        const shut = !!closed[group.group];
        return (
          <View key={group.group} style={styles.group}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: !shut }}
              onPress={() =>
                setClosed(state => ({
                  ...state,
                  [group.group]: !state[group.group],
                }))
              }
              style={styles.groupTitle}
            >
              <AppText weight="bold" style={styles.groupLabel}>
                {group.group}
              </AppText>
              <ChevronDown
                size={13}
                color="#a3adc2"
                style={shut ? styles.chevronShut : styles.chevron}
              />
            </Pressable>
            {!shut &&
              group.items.map(item => {
                const active = isActive(item, path);
                const Icon = item.icon;
                const count = item.badge && unread > 0 ? unread : 0;
                return (
                  <Pressable
                    key={item.to}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => onSelect(item.to)}
                    style={[styles.link, active && styles.linkOn]}
                  >
                    <Icon size={18} color={active ? colors.royal : '#8f9ab1'} />
                    <AppText
                      weight="semibold"
                      style={[styles.linkLabel, active && styles.linkLabelOn]}
                    >
                      {item.label}
                    </AppText>
                    {count > 0 && (
                      <View style={styles.count}>
                        <AppText weight="bold" style={styles.countText}>
                          {count}
                        </AppText>
                      </View>
                    )}
                  </Pressable>
                );
              })}
          </View>
        );
      })}
    </ScrollView>
  );
}

function Avatar({ initials }: { initials: string }) {
  return (
    <View style={styles.avatar}>
      <Svg width={38} height={38}>
        <Defs>
          <LinearGradient id="avatar" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#102244" />
            <Stop offset="0.6" stopColor="#1854C7" />
            <Stop offset="1" stopColor="#73C9FF" />
          </LinearGradient>
        </Defs>
        <Rect width={38} height={38} fill="url(#avatar)" />
      </Svg>
      <AppText weight="bold" style={styles.avatarText}>
        {initials}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fbfcfe' },
  header: {
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(232, 235, 242, 0.85)',
    backgroundColor: 'rgba(251, 252, 254, 0.94)',
  },
  burger: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: { flex: 1, minWidth: 0, justifyContent: 'center' },
  title: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  body: { flex: 1 },
  bottom: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.96)',
    paddingTop: 6,
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    borderRadius: 16,
  },
  tabPill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 16,
    backgroundColor: '#eef4ff',
  },
  tabOn: { color: colors.ink, fontSize: 11 },
  tabOff: { color: '#8a95ad', fontSize: 11 },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 40,
  },
  scrim: { backgroundColor: 'rgba(11, 20, 48, 0.32)' },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    shadowColor: '#102244',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 12, height: 0 },
    elevation: 16,
  },
  glow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    left: -100,
    top: -110,
    backgroundColor: 'rgba(115, 201, 255, 0.22)',
  },
  drawerHead: {
    height: 76,
    justifyContent: 'center',
    paddingLeft: 22,
    paddingRight: 14,
  },
  nav: { flex: 1 },
  navContent: { paddingHorizontal: 14, paddingBottom: 18 },
  group: { marginTop: 14 },
  groupTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  groupLabel: {
    color: '#a3adc2',
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  chevron: { transform: [{ rotate: '0deg' }] },
  chevronShut: { transform: [{ rotate: '-90deg' }] },
  link: {
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  linkOn: {
    backgroundColor: '#eef4ff',
    borderWidth: 1,
    borderColor: '#e1eafa',
  },
  linkLabel: { color: '#4b5671', fontSize: 14.5, flex: 1 },
  linkLabelOn: { color: colors.ink },
  count: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { color: colors.white, fontSize: 11 },
  drawerFoot: {
    borderTopWidth: 1,
    borderTopColor: '#eef1f6',
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  me: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { position: 'absolute', color: colors.white, fontSize: 13 },
  meText: { flex: 1, minWidth: 0 },
  meName: { color: colors.ink, fontSize: 14 },
  meId: { color: colors.subtle, fontSize: 12, marginTop: 1 },
  signOut: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutScrim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: 'rgba(11, 20, 48, 0.42)',
  },
  logoutCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.white,
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
    alignItems: 'center',
  },
  logoutIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eef4ff',
    marginBottom: 12,
  },
  logoutTitle: { color: colors.ink, fontSize: 20 },
  logoutBody: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  logoutActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
    alignSelf: 'stretch',
  },
  logoutAction: { flex: 1 },
});
