export function formatDate(iso?: string | null, withTime = false) {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleString('en-US', withTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatPercent(value?: string | number | null) {
  if (value === null || value === undefined || value === '') return '—';
  return `${Number(value).toFixed(2).replace(/\.00$/, '')}%`;
}

export function titleCase(value?: string) {
  return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase());
}

export function timeAgo(iso?: string) {
  if (!iso) return '—';
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}
