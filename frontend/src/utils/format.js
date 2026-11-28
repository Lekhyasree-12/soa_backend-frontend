export function formatCurrency(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatCompactCurrency(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: Math.abs(num) >= 10000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthShort(monthName) {
  if (!monthName) return '';
  return monthName.slice(0, 1) + monthName.slice(1, 3).toLowerCase();
}

export function getStatusMeta(status) {
  const normalized = String(status || '').toUpperCase().replace(/\s+/g, '_');
  switch (normalized) {
    case 'UNDER_BUDGET':
      return { label: 'Under Budget', tone: 'success' };
    case 'NEAR_LIMIT':
    case 'WARNING':
      return { label: normalized === 'WARNING' ? 'Warning' : 'Near Limit', tone: 'warning' };
    case 'OVER_BUDGET':
    case 'CRITICAL':
      return { label: normalized === 'CRITICAL' ? 'Critical' : 'Over Budget', tone: 'danger' };
    case 'NOT_SET':
    default:
      return { label: status ? status.replace(/_/g, ' ') : 'Not Set', tone: 'neutral' };
  }
}

export const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];
