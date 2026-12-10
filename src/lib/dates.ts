const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayDate(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

export const todayISO = () => toISO(todayDate());

export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** First day of the month n months after d. */
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);

export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export const diffDays = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86400000);

export function fmtDate(s: string | Date, withYear = false): string {
  const d = typeof s === 'string' ? parseISO(s) : s;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

export function fmtDayHeading(s: string): string {
  const d = parseISO(s);
  const t = todayDate();
  const n = diffDays(d, t);
  if (n === 0) return 'Today';
  if (n === -1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

export const fmtMonthShort = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' });
export const fmtMonthLong = (d: Date) =>
  d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export function relativeDue(d: Date, today: Date): string {
  const n = diffDays(d, today);
  if (n < 0) return `Overdue · ${fmtDate(d)}`;
  if (n === 0) return 'Due today';
  if (n === 1) return 'Tomorrow';
  if (n < 7) return `In ${n} days`;
  return fmtDate(d);
}
