export const CYCLE_STATUS_LABEL: Record<string, string> = {
  active: 'Earning',
  reinvest_window: 'Reinvestment window',
  suspended: 'Suspended',
  awaiting_reinvest: 'Waiting for reinvestment',
  closed: 'Closed',
};

export type CycleLike = {
  status?: string | null;
  canReinvest?: boolean | null;
  unlockRequired?: boolean | null;
} | null | undefined;

export function cycleStatusLabel(status?: string | null) {
  return CYCLE_STATUS_LABEL[status || ''] || status || '—';
}

export function cyclePurchaseLocked(cycle?: CycleLike) {
  if (!cycle) return false;
  if (cycle?.canReinvest) return false;
  return Boolean(cycle?.unlockRequired) || cycle?.status === 'awaiting_reinvest' || cycle?.status === 'suspended';
}

export function cycleStartsNew(cycle?: CycleLike) {
  return Boolean(cycle && (cycle?.status === 'reinvest_window' || cycle?.canReinvest));
}
