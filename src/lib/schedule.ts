import { addDays, daysInMonth, diffDays, parseISO, toISO } from './dates';
import type { Recurring, Transaction } from './types';

const t = (d: Date) => d.getTime();

/** All scheduled due dates of r that fall within [from, to]. */
export function occurrences(r: Recurring, from: Date, to: Date): Date[] {
  const start = parseISO(r.startDate);
  let hi = to;
  if (r.endDate) {
    const e = parseISO(r.endDate);
    if (t(e) < t(hi)) hi = e;
  }
  const lo = t(start) > t(from) ? start : from;
  const out: Date[] = [];
  if (t(lo) > t(hi)) return out;

  const inRange = (d: Date) => t(d) >= t(lo) && t(d) <= t(hi);

  switch (r.frequency) {
    case 'once':
      if (inRange(start)) out.push(start);
      break;
    case 'weekly': {
      const k = Math.max(0, Math.ceil(diffDays(lo, start) / 7));
      for (let d = addDays(start, k * 7); t(d) <= t(hi); d = addDays(d, 7)) out.push(d);
      break;
    }
    case 'monthly': {
      const anchor = start.getDate();
      for (let c = new Date(lo.getFullYear(), lo.getMonth(), 1); t(c) <= t(hi); c = new Date(c.getFullYear(), c.getMonth() + 1, 1)) {
        const d = new Date(c.getFullYear(), c.getMonth(), Math.min(anchor, daysInMonth(c.getFullYear(), c.getMonth())));
        if (inRange(d)) out.push(d);
      }
      break;
    }
    case 'yearly': {
      const am = start.getMonth();
      const ad = start.getDate();
      for (let y = lo.getFullYear(); y <= hi.getFullYear(); y++) {
        const d = new Date(y, am, Math.min(ad, daysInMonth(y, am)));
        if (inRange(d)) out.push(d);
      }
      break;
    }
  }
  return out;
}

/** What r costs or earns per month on average. One-time items count as 0. */
export function monthlyEquivalent(r: Recurring): number {
  switch (r.frequency) {
    case 'monthly':
      return r.amount;
    case 'weekly':
      return (r.amount * 52) / 12;
    case 'yearly':
      return r.amount / 12;
    default:
      return 0;
  }
}

export const paidKey = (recurringId: string, forDate: string) => `${recurringId}|${forDate}`;

/** Amount paid so far towards each due date (key: recurringId|forDate). Supports partial payments. */
export type PaidMap = Map<string, number>;

export function paidAmounts(txs: Transaction[]): PaidMap {
  const m: PaidMap = new Map();
  for (const x of txs) if (x.recurringId && x.forDate) {
    const k = paidKey(x.recurringId, x.forDate);
    m.set(k, (m.get(k) ?? 0) + x.amount);
  }
  return m;
}

export interface Occurrence {
  r: Recurring;
  date: Date;
  iso: string;
  /** Paid so far towards this due date. */
  paidAmount: number;
  /** Still to pay / receive. */
  remaining: number;
  paid: boolean;
}

function occ(r: Recurring, d: Date, paid: PaidMap): Occurrence {
  const iso = toISO(d);
  const paidAmount = paid.get(paidKey(r.id, iso)) ?? 0;
  const remaining = Math.max(0, r.amount - paidAmount);
  return { r, date: d, iso, paidAmount, remaining, paid: remaining <= 0 };
}

/** Every due date of the active items within [from, to], with paid status, in date order. */
export function schedule(items: Recurring[], paid: PaidMap, from: Date, to: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (const r of items) {
    if (!r.active) continue;
    for (const d of occurrences(r, from, to)) out.push(occ(r, d, paid));
  }
  return out.sort((a, b) => t(a.date) - t(b.date));
}

/** One-time items dated before `before` that are still not fully settled (overdue). */
export function overdueOnce(items: Recurring[], paid: PaidMap, before: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (const r of items) {
    if (!r.active || r.frequency !== 'once') continue;
    const d = parseISO(r.startDate);
    if (t(d) >= t(before)) continue;
    const o = occ(r, d, paid);
    if (!o.paid) out.push(o);
  }
  return out.sort((a, b) => t(a.date) - t(b.date));
}

/** The single due date of a one-time item, with what's left. */
export const onceStatus = (r: Recurring, paid: PaidMap) => occ(r, parseISO(r.startDate), paid);

/** First not-fully-paid due date on or after `from` (looks ~13 months ahead). */
export function nextDue(r: Recurring, paid: PaidMap, from: Date): Date | null {
  for (const d of occurrences(r, from, addDays(from, 400))) {
    if ((paid.get(paidKey(r.id, toISO(d))) ?? 0) < r.amount) return d;
  }
  return null;
}
