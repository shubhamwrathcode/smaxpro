export type Money = { amount: string; currency?: string };

export const AMOUNT_PATTERN = /^\d{1,9}(\.\d{1,2})?$/;

export function toCents(value?: string | number | null) {
  if (value === null || value === undefined || value === '') return 0;
  const str = String(value).trim();
  const negative = str.startsWith('-');
  const [whole, frac = ''] = str.replace('-', '').split('.');
  const cents = parseInt(whole || '0', 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
  return negative ? -cents : cents;
}

export function fromCents(cents: number) {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  return `${negative ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export function money(amount: string | number, currency = 'USD'): Money {
  return { amount: typeof amount === 'number' ? fromCents(amount) : String(amount), currency };
}

export function formatMoney(value?: Money | null, opts: { fallback?: string } = {}) {
  if (!value || value.amount === null || value.amount === undefined) return opts.fallback || '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: value.currency || 'USD',
    minimumFractionDigits: 2,
  }).format(Number(value.amount));
}
