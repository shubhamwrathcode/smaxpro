/**
 * Package ROI is a target (amount × multiplier) spread across `days` weekdays.
 * dailyRoiPercent in API responses is 100 ÷ days, a percent of that target.
 */

export type RoiRecord = {
  days?: number | string | null;
  payoutDays?: number | string | null;
  payoutMultiplier?: number | string | null;
  multiplier?: number | string | null;
} | null | undefined;

export function packageDays(record?: RoiRecord) {
  const raw = record?.days != null ? record?.days : record?.payoutDays;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function packageMultiplier(record?: RoiRecord) {
  const raw = record?.payoutMultiplier != null ? record?.payoutMultiplier : record?.multiplier;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function formatMultiple(n?: number | null) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  const v = Number(n);
  const text = Math.abs(v - Math.round(v)) < 1e-9
    ? String(Math.round(v))
    : String(Math.round(v * 100) / 100);
  return `${text}X`;
}

export function targetCents(principalCents: number, multiplier: number) {
  return Math.round(principalCents * Number(multiplier));
}

/** Target ÷ days, rounded to cents. The last weekday can be smaller. */
export function regularDailyCents(targetCentsValue: number, days: number) {
  const n = Number(days);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(targetCentsValue / n);
}
