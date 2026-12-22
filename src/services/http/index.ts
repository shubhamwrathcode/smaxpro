import type { CreatedInvestment, DashboardSummary, DepositAddress, DepositCurrency, DepositPage, DirectPage, EarningCyclePage, EarningPage, EarningSummary, InvestmentDetail, InvestmentPage, LedgerPage, NotificationPage, PackageList, PlanDetails, PlanQuote, RankSnapshot, TeamChild, TeamOverview, TransferConfig, TransferItem, TransferPage, VerifyDepositResult, WalletSummary, WithdrawalConfig, WithdrawalItem, WithdrawalPage, WithdrawalPreview } from '../member';
import {
  applySession,
  clearSession,
  getAccessToken,
  refreshSession,
  request,
  type SessionTokens,
} from './client';
import { readRefreshToken } from './sessionStore';

const get = (path: string, query?: Record<string, string | number | boolean | null | undefined>) =>
  request('GET', path, { query });
const post = (path: string, body?: unknown, skipAuthRetry?: boolean) =>
  request('POST', path, { body, skipAuthRetry });
const patch = (path: string, body?: unknown) => request('PATCH', path, { body });
const put = (path: string, body?: unknown) => request('PUT', path, { body });

type Session = SessionTokens & { user: MemberUser };

export type MemberUser = {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  userId?: string;
  referralCode?: string;
  role?: string;
  emailVerified?: boolean;
  joinedAt?: string;
  sponsor?: { name?: string; referralCode?: string } | null;
};

export type NotificationPrefs = {
  emailEarnings: boolean;
  emailWithdrawals: boolean;
  emailTeam: boolean;
  emailMarketing: boolean;
  inAppAll: boolean;
};

/**
 * HTTP adapter. Login is ported first; other groups stay in the website
 * contract and will be added with their screens.
 */
export type DefaultSponsor = { referralCode?: string; note?: string };
export type RegisterResult = { email: string; userId?: string };

export const httpApi = {
  auth: {
    validateReferral: (code: string) =>
      get(`/auth/referrals/${encodeURIComponent(code)}`) as Promise<{ sponsorName: string }>,
    defaultSponsor: () => get('/auth/default-sponsor') as Promise<DefaultSponsor>,
    register: (body: {
      name: string;
      email: string;
      password: string;
      referralCode: string;
      acceptTerms: boolean;
    }) => post('/auth/register', body) as Promise<RegisterResult>,
    login: async (body: { userId: string; password: string }) => {
      const data = (await post('/auth/login', body)) as Session;
      await applySession(data);
      return data;
    },
    demoLogin: (_kind?: 'active' | 'fresh'): Promise<{ user: MemberUser }> =>
      Promise.reject(new Error('Demo login is only available in demo mode.')),
    logout: async () => {
      const refreshToken = await readRefreshToken();
      try {
        await post('/auth/logout', refreshToken ? { refreshToken } : {}, true);
      } finally {
        await clearSession();
      }
      return { ok: true };
    },
    forgotPassword: (body: { userId?: string; email?: string }) =>
      post('/auth/forgot-password', body) as Promise<{ maskedEmail?: string; userId?: string; sent?: boolean }>,
    resetPassword: (body: {
      userId?: string;
      email?: string;
      otp: string;
      password: string;
      confirmPassword: string;
    }) => post('/auth/reset-password', body),
    me: async () => {
      // After a reload the in-memory access token is gone. Restore it from the
      // stored refresh token before asking who is signed in.
      if (!getAccessToken()) {
        try {
          await refreshSession();
        } catch {
          // No stored refresh token and no refresh cookie. /auth/me decides if the session is gone.
        }
      }
      try {
        return (await get('/auth/me')) as MemberUser;
      } catch (e) {
        const status = (e as { status?: number }).status;
        if (status !== 401) throw e;
        try {
          await refreshSession();
        } catch (refreshErr) {
          await clearSession();
          throw refreshErr;
        }
        return (await get('/auth/me')) as MemberUser;
      }
    },
  },
  plan: {
    get: () => get('/plan') as Promise<PlanDetails>,
    quote: (amount: string) => post('/plan/quote', { amount, currency: 'USD' }) as Promise<PlanQuote>,
  },
  packages: {
    list: () => get('/packages') as Promise<PackageList>,
  },
  dashboard: {
    summary: () => get('/dashboard/summary') as Promise<DashboardSummary>,
  },
  investments: {
    list: ({ status, page }: { status?: string; page?: number } = {}) =>
      get('/investments', { status: status === 'all' ? undefined : status, page }) as Promise<InvestmentPage>,
    get: (id: string) => get(`/investments/${encodeURIComponent(id)}`) as Promise<InvestmentDetail>,
    create: ({ packageId, amount }: { packageId: string; amount: string }) =>
      post('/investments', { packageId, amount, currency: 'USD' }) as Promise<CreatedInvestment>,
  },
  earnings: {
    summary: () => get('/earnings/summary') as Promise<EarningSummary[]>,
    list: ({ type, page }: { type?: string; page?: number } = {}) => get('/earnings', { type, page }) as Promise<EarningPage>,
    cycle: () => get('/earnings/cycle') as Promise<EarningCyclePage>,
  },
  team: {
    overview: () => get('/team/overview') as Promise<TeamOverview>,
    directs: ({ page }: { page?: number } = {}) => get('/team/directs', { page }) as Promise<DirectPage>,
    children: (memberId: string) => get(`/team/tree/${encodeURIComponent(memberId)}/children`) as Promise<TeamChild[]>,
    rank: () => get('/team/rank') as Promise<RankSnapshot>,
  },
  withdrawals: {
    config: () => get('/withdrawals/config') as Promise<WithdrawalConfig>,
    preview: ({ amount }: { amount: string }) => get('/withdrawals/preview', { amount }) as Promise<WithdrawalPreview>,
    list: ({ status, page }: { status?: string; page?: number } = {}) =>
      get('/withdrawals', { status: status === 'all' ? undefined : status, page }) as Promise<WithdrawalPage>,
    get: (id: string) => get(`/withdrawals/${encodeURIComponent(id)}`) as Promise<WithdrawalItem>,
    create: ({ amount, destination }: { amount: string; destination: { type: string; address: string } }) =>
      post('/withdrawals', { amount, currency: 'USD', destination }) as Promise<WithdrawalItem>,
    cancel: (id: string) => post(`/withdrawals/${encodeURIComponent(id)}/cancel`) as Promise<WithdrawalItem>,
  },
  wallet: {
    summary: () => get('/wallet') as Promise<WalletSummary>,
    ledger: ({ page }: { page?: number } = {}) => get('/wallet/ledger', { page }) as Promise<LedgerPage>,
    depositAddress: () => get('/wallet/deposit-address') as Promise<DepositAddress>,
    verifyDeposit: (body: Record<string, never> = {}) => post('/wallet/verify-deposit', body) as Promise<VerifyDepositResult>,
    bep20Deposits: ({ page }: { page?: number } = {}) => get('/wallet/bep20-deposits', { page }) as Promise<DepositPage>,
    depositCurrencies: () => get('/wallet/deposit-currencies') as Promise<DepositCurrency[]>,
    transferConfig: () => get('/wallet/transfers/config') as Promise<TransferConfig>,
    transfers: ({ page }: { page?: number } = {}) => get('/wallet/transfers', { page }) as Promise<TransferPage>,
    createTransfer: ({ recipient, amount }: { recipient: string; amount: string }) =>
      post('/wallet/transfers', { recipient, amount }) as Promise<TransferItem>,
  },
  notifications: {
    list: ({ page }: { page?: number } = {}) => get('/notifications', { page }) as Promise<NotificationPage>,
    unreadCount: () => get('/notifications/unread-count') as Promise<{ unread?: number }>,
    markRead: (id: string) => post(`/notifications/${encodeURIComponent(id)}/read`),
    markAllRead: () => post('/notifications/read-all'),
  },
  profile: {
    update: (body: { name: string; phone: string }) => patch('/profile', body) as Promise<MemberUser>,
    changePassword: (body: { currentPassword: string; newPassword: string }) =>
      post('/profile/password', body) as Promise<{ ok?: boolean }>,
    getPreferences: () => get('/profile/notification-preferences') as Promise<NotificationPrefs>,
    updatePreferences: (body: NotificationPrefs) => put('/profile/notification-preferences', body) as Promise<NotificationPrefs>,
  },
};
