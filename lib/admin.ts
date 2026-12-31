export const ADMIN_EMAIL = (
  process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'miranda.roger@gmail.com'
)
  .trim()
  .toLowerCase();

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function formatCurrency(amount: number | string | undefined | null): string {
  const num =
    typeof amount === 'string'
      ? parseFloat(amount.replace(/,/g, ''))
      : Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `L.${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function parseFirestoreDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'object' && value !== null) {
    const maybeTimestamp = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTimestamp.toDate === 'function') {
      const d = maybeTimestamp.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof maybeTimestamp.seconds === 'number') {
      return new Date(maybeTimestamp.seconds * 1000);
    }
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function formatDateShort(value: unknown): string {
  const d = parseFirestoreDate(value);
  if (!d) return '—';
  return d.toLocaleDateString('es-HN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const RESERVATION_STATUSES = [
  'Pendiente',
  'Aprobada',
  'En Curso',
  'Completada',
  'Cancelada',
] as const;

export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export function getStatusBadgeClasses(status?: string): string {
  switch ((status || '').toLowerCase()) {
    case 'confirmada':
    case 'aprobada':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'en curso':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'completada':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'pendiente':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'cancelada':
    case 'rechazada':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}
