import type { ComponentType } from 'react';
import {
  ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Bell, Briefcase, Coins, History, Home,
  Layers, LayoutDashboard, LifeBuoy, Medal, Network, ReceiptText, Share2, ShieldCheck, Sparkles,
  UserRound, Wallet,
} from 'lucide-react-native';

type Icon = ComponentType<{ size?: number; color?: string }>;

export type MenuItem = {
  to: string;
  label: string;
  icon: Icon;
  match?: (path: string) => boolean;
  badge?: boolean;
  detail?: string;
};

const starts = (prefix: string) => (path: string) => path === prefix || path.startsWith(`${prefix}/`);

export const NAV: { group: string; items: MenuItem[] }[] = [
  { group: 'Overview', items: [{ to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  { group: 'My Portfolio', items: [
    { to: '/app/wallet', label: 'My Wallet', icon: Wallet },
    { to: '/app/investments/new', label: 'Explore Packages', icon: Sparkles },
    { to: '/app/investments', label: 'My Packages', icon: Briefcase, match: path => starts('/app/investments')(path) && path !== '/app/investments/new', detail: 'Package details' },
  ] },
  { group: 'My Network', items: [
    { to: '/app/team', label: 'Referral Program', icon: Share2, match: path => path === '/app/team' },
    { to: '/app/network', label: 'My Network', icon: Network },
    { to: '/app/team/levels', label: 'Level Overview', icon: Layers },
    { to: '/app/team/rank', label: 'Rank', icon: Medal },
  ] },
  { group: 'Rewards', items: [{ to: '/app/earnings', label: 'Reward History', icon: Coins }] },
  { group: 'Transactions', items: [
    { to: '/app/deposit', label: 'Deposit', icon: ArrowDownToLine, match: path => path === '/app/deposit' || path.startsWith('/app/deposit/'), detail: 'Deposit history' },
    { to: '/app/transfer', label: 'Transfer', icon: ArrowLeftRight },
    { to: '/app/withdrawals/new', label: 'Withdraw', icon: ArrowUpFromLine },
    { to: '/app/withdrawals', label: 'Withdrawals', icon: History, match: path => starts('/app/withdrawals')(path) && path !== '/app/withdrawals/new', detail: 'Withdrawal details' },
    { to: '/app/transactions', label: 'Transaction History', icon: ReceiptText },
  ] },
  { group: 'Account', items: [
    { to: '/app/settings', label: 'My Profile', icon: UserRound },
    { to: '/app/security', label: 'Security', icon: ShieldCheck },
    { to: '/app/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/app/support', label: 'Help & Support', icon: LifeBuoy },
  ] },
];

export const BOTTOM: MenuItem[] = [
  { to: '/app/dashboard', label: 'Home', icon: Home },
  { to: '/app/wallet', label: 'Wallet', icon: Wallet },
  { to: '/app/investments', label: 'Packages', icon: Briefcase, match: starts('/app/investments') },
  { to: '/app/team', label: 'Referral', icon: Share2, match: path => starts('/app/team')(path) || path === '/app/network' },
  { to: '/app/settings', label: 'Profile', icon: UserRound, match: path => path === '/app/settings' || path === '/app/security' || path.startsWith('/app/support') },
];

export function isActive(item: MenuItem, path: string) {
  return item.match ? item.match(path) : starts(item.to)(path);
}

export function currentItem(path: string) {
  for (const group of NAV) {
    for (const item of group.items) {
      if (isActive(item, path)) return { group: group.group, item };
    }
  }
  return null;
}
