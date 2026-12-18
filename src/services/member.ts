import type { Money } from '../lib/money';

export type EarningRow = { type: string; net: Money };
export type SeriesPoint = { date: string; value: Money };
export type ActivityItem = {
  id: string;
  kind: 'earning' | 'withdrawal' | 'investment' | string;
  title: string;
  at: string;
  amount: Money;
  link?: string;
};

export type DashboardSummary = {
  activeInvestment: Money;
  pendingInvestments: number;
  directReferrals: number;
  qualifyingReferrals: number;
  teamSize: number;
  payableLevels?: number;
  unlockedLevels: number;
  maxLevels: number;
  distributionDepth?: number;
  earningsByType: EarningRow[];
  pendingWithdrawals: { total: Money; count: number };
  earningsSeries: SeriesPoint[];
  totalEarned: Money;
  recentActivity: ActivityItem[];
  cap: { usedPercent: number | string; used: Money; limit: Money | null; multiple: number | string };
  earningCycle?: EarningCycle | null;
};

export type EarningCycle = {
  id?: string;
  cycleNumber?: number;
  status?: string;
  investmentAmount?: Money;
  packageEntitlement?: Money;
  eligibleIncome?: Money;
  remainingPayable?: Money;
  overallCap?: Money;
  capMultiple?: number | string;
  roiDailyAmount?: Money;
  roiRemainingDays?: number;
  roiCredited?: Money;
  directCredited?: Money;
  levelCredited?: Money;
  otherCredited?: Money;
  canReinvest?: boolean;
  unlockRequired?: boolean;
  reinvestDeadline?: string | null;
  scheduleRevised?: boolean;
  capReached?: boolean;
};

export type EarningCyclePage = {
  current?: EarningCycle | null;
  items?: EarningCycle[];
};

export type WalletSummary = {
  total: Money;
  available: Money;
  reserved: Money;
};

export type DepositAddress = { chain?: string; address: string };

export type DepositCurrency = {
  shortName?: string;
  minDeposit?: number | string;
};

export type Bep20Deposit = {
  id: string;
  shortName?: string;
  chain?: string;
  amount: Money;
  transactionHash?: string | null;
  createdAt: string;
};

export type DepositPage = {
  items: Bep20Deposit[];
  page: number;
  pageSize: number;
  total: number;
};

export type VerifyDepositResult = {
  message?: string;
  depositsFound?: number;
};

export type TransferConfig = {
  minimum: Money;
  maximum: Money;
  fee: Money;
  note?: string;
};

export type TransferItem = {
  id: string;
  reference: string;
  amount: Money;
  direction: string;
  status: string;
  createdAt: string;
};

export type TransferPage = {
  items: TransferItem[];
  page: number;
  pageSize: number;
  total: number;
};

export type LedgerEntry = {
  id: string;
  date: string;
  type?: string;
  category?: string;
  description: string;
  amount: Money;
  balanceAfter?: Money;
  reference?: string | null;
};

export type WithdrawalDestination = { type?: string; label: string; address?: string };
export type WithdrawalEvent = { at: string; label: string; detail?: string };
export type WithdrawalItem = {
  id: string;
  amount: Money;
  feePercent?: string | number | null;
  fee?: Money | null;
  netPayout?: Money | null;
  feeConfigured?: boolean;
  destination: WithdrawalDestination;
  status: string;
  fundsState?: string;
  providerReference?: string | null;
  createdAt: string;
  updatedAt?: string;
  timeline?: WithdrawalEvent[];
};
export type WithdrawalConfig = {
  minimum: Money;
  maximum?: Money | null;
  feePercent?: string | number | null;
  feeConfigured?: boolean;
  destinationTypes: { type: string; label: string; placeholder?: string }[];
  note?: string;
};

export type WithdrawalPreview = {
  amount: Money;
  feePercent?: string | number | null;
  fee: Money;
  netPayout: Money;
  available: Money;
  sufficient: boolean;
};

export type WithdrawalPage = {
  items: WithdrawalItem[];
  page: number;
  pageSize: number;
  total: number;
};

export type LedgerPage = {
  items: LedgerEntry[];
  page?: number;
  pageSize?: number;
  total?: number;
};

export type TeamOverview = {
  memberId?: string;
  referralCode?: string;
  teamSize: number;
  levelsPerQualifyingDirect?: number;
  maxLevels: number;
  unlockedLevels: number;
  payableLevels?: number;
  distributionDepth?: number;
  qualifyingReferrals: number;
  directReferrals: number;
  qualificationNote?: string;
};

export type RankLeg = { id: string; name: string; volume: Money };
export type RankProgress = { label: string; percent: number | string };
export type RankSnapshot = {
  currentRank: { name: string } | null;
  pendingConfiguration?: boolean;
  pending?: string[];
  rule: { powerLegPercent: string | number; remainingLegsPercent: string | number };
  powerLeg: { memberName: string; volume: Money; sharePercent: number | string } | null;
  remainingLegs: { count: number; volume: Money; sharePercent: number | string };
  legs: RankLeg[];
  qualificationProgress: RankProgress[] | null;
};

export type TeamChild = {
  id: string;
  name: string;
  referralCode?: string;
  joinedAt?: string;
  leg?: string;
  activeInvestment?: Money;
  qualifying?: boolean;
  childrenCount?: number;
  teamSize?: number;
};

export type DirectReferral = {
  id: string;
  name: string;
  referralCode?: string;
  joinedAt?: string;
  leg?: string;
  activeInvestment?: Money;
  qualifying?: boolean;
  teamSize?: number;
};

export type DirectPage = {
  items: DirectReferral[];
  page: number;
  pageSize: number;
  total: number;
};

export type PlanLevelRate = { level: number; ratePercent: string | number };

export type PlanDetails = {
  levels?: {
    maxLevels?: number;
    levelsPerQualifyingDirect?: number;
    allocation?: PlanLevelRate[];
    pending?: string[];
  };
};

export type PackageDef = {
  id: string;
  name: string;
  unlimited?: boolean;
  minAmount: Money;
  maxAmount?: Money;
  dailyRoiPercent?: string | number;
  days?: number | string;
  payoutDays?: number | string;
  payoutMultiplier?: number | string;
  multiplier?: number | string;
};

export type PackageList = { items?: PackageDef[]; note?: string };
export type PlanQuote = { amount: Money };
export type CreatedInvestment = {
  id: string;
  investmentId?: string;
  packageId?: string;
  packageName?: string;
  amount?: Money;
  targetReturn?: Money;
  regularDailyRoi?: Money;
  firstRoiDate?: string | null;
  paymentMethod?: string;
  status?: string;
  days?: number | string;
  payoutDays?: number | string;
  payoutMultiplier?: number | string;
  multiplier?: number | string;
};

export type EarningSummary = {
  type: string;
  count: number;
  gross: Money;
  deduction: Money;
  net: Money;
};

export type EarningEntry = {
  id: string;
  type: string;
  date: string;
  source: string;
  gross: Money;
  deduction: Money;
  net: Money;
  status: string;
};

export type EarningPage = {
  items: EarningEntry[];
  page: number;
  pageSize: number;
  total: number;
  pendingConfiguration?: boolean;
};

export const INCOME_TYPES = [
  { key: 'roi', label: 'Daily ROI' },
  { key: 'direct', label: 'Direct referral' },
  { key: 'level', label: 'Level' },
  { key: 'rank', label: 'Rank' },
  { key: 'matching', label: 'Matching' },
];

export type InvestmentItem = {
  id: string;
  investmentId?: string;
  packageName?: string;
  amount: Money;
  status: string;
  dailyRatePercent?: string | number;
  dailyRoiPercent?: string | number;
  days?: number | string;
  payoutDays?: number | string;
  payoutMultiplier?: number | string;
  multiplier?: number | string;
  regularDailyRoi?: Money;
  totalRoiCredited?: Money;
  remainingReturn?: Money;
  activatedAt?: string;
};

export type TimelineEvent = { at: string; label: string; detail?: string };

export type InvestmentDetail = InvestmentItem & {
  targetReturn?: Money;
  termsStatus?: string;
  termsNote?: string;
  lastRoiAt?: string | null;
  paymentStatus?: string;
  paymentReference?: string | null;
  paymentMethod?: string;
  createdAt?: string;
  roiEligibleAt?: string | null;
  firstRoiDate?: string | null;
  roiCompletedAt?: string | null;
  timeline?: TimelineEvent[];
};

export type InvestmentPage = {
  items: InvestmentItem[];
  page: number;
  pageSize: number;
  total: number;
};

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  category: string;
  read: boolean;
  createdAt: string;
};

export type NotificationPage = {
  items: NotificationItem[];
  page: number;
  pageSize: number;
  total: number;
  unread: number;
};
