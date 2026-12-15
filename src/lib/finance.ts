import { useEffect, useMemo, useState } from 'react';
import { addDays, addMonths, endOfMonth, fmtMonthShort, monthKey, parseISO, startOfMonth, toISO, todayDate, todayISO } from './dates';
import { SUBSCRIPTIONS } from './categories';
import { balanceOf, savingsTotal } from './ops';
import { monthlyEquivalent, nextDue, onceStatus, overdueOnce, paidAmounts, schedule, type Occurrence } from './schedule';
import { useStore } from './store';
import type { AppData, Recurring, Transaction } from './types';

export interface ForecastPoint {
  label: string;
  balance: number;
  income: number;
  expense: number;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const remainingOf = (xs: Occurrence[]) => sum(xs.map((o) => o.remaining));

export function txInMonth(txs: Transaction[], d: Date): Transaction[] {
  const k = monthKey(d);
  return txs.filter((x) => x.date.startsWith(k));
}

/**
 * Today's date as YYYY-MM-DD. Re-checks every minute and when the tab becomes visible,
 * so an app left open overnight rolls over to the new day.
 */
export function useToday(): string {
  const [iso, setIso] = useState(todayISO);
  useEffect(() => {
    const check = () => setIso(todayISO());
    const id = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return iso;
}

/** Everything the dashboard needs, derived from the stored data. */
export function useFinance() {
  const { data } = useStore();
  const todayIso = useToday();
  return useMemo(() => computeFinance(data, parseISO(todayIso)), [data, todayIso]);
}

export const isOnce = (r: Recurring) => r.frequency === 'once';

/** Pure version of useFinance, for any date (used by tests). */
export function computeFinance(data: AppData, today: Date) {
  const balance = balanceOf(data);
  const savingsPot = savingsTotal(data);
  const mStart = startOfMonth(today);
  const mEnd = endOfMonth(today);
  const paid = paidAmounts(data.transactions);
  const active = data.recurring.filter((r) => r.active);
  const repeating = active.filter((r) => !isOnce(r));
  const once = active.filter(isOnce);

  // Everything due this month, plus one-time payments from earlier months still open.
  const overdue = overdueOnce(active, paid, mStart);
  const thisMonth = [...overdue, ...schedule(active, paid, mStart, mEnd)];
  const pendingThisMonth = thisMonth.filter((o) => !o.paid);
  const pendingIncome = remainingOf(pendingThisMonth.filter((o) => o.r.kind === 'income'));
  const pendingExpense = remainingOf(pendingThisMonth.filter((o) => o.r.kind === 'expense'));

  const monthTx = txInMonth(data.transactions, today);
  const received = sum(monthTx.filter((x) => x.kind === 'income').map((x) => x.amount));
  const passiveReceived = sum(monthTx.filter((x) => x.kind === 'income' && x.passive).map((x) => x.amount));
  const spent = sum(monthTx.filter((x) => x.kind === 'expense').map((x) => x.amount));
  const savedThisMonth = received - spent;
  const projectedEOM = balance + pendingIncome - pendingExpense;

  // One-time money owed, whatever its date.
  const openOnce = once.map((r) => onceStatus(r, paid)).filter((o) => !o.paid);
  const owedToMe = remainingOf(openOnce.filter((o) => o.r.kind === 'income'));
  const owedByMe = remainingOf(openOnce.filter((o) => o.r.kind === 'expense'));
  const repeatingPending = pendingThisMonth.filter((o) => !isOnce(o.r));
  const repeatingIncomeLeft = remainingOf(repeatingPending.filter((o) => o.r.kind === 'income'));
  const repeatingExpenseLeft = remainingOf(repeatingPending.filter((o) => o.r.kind === 'expense'));
  /** Where you'll end up once everything owed is settled and this month's plan runs. */
  const expectedAll = balance + owedToMe - owedByMe + repeatingIncomeLeft - repeatingExpenseLeft;

  const monthlyIncome = sum(repeating.filter((r) => r.kind === 'income').map(monthlyEquivalent));
  const monthlyPassive = sum(repeating.filter((r) => r.kind === 'income' && r.passive).map(monthlyEquivalent));
  const monthlyExpense = sum(repeating.filter((r) => r.kind === 'expense').map(monthlyEquivalent));
  const subs = repeating
    .filter((r) => r.kind === 'expense' && r.category === SUBSCRIPTIONS)
    .map((r) => ({ r, monthly: monthlyEquivalent(r), next: nextDue(r, paid, mStart) }))
    .sort((a, b) => b.monthly - a.monthly);
  const monthlySubs = sum(subs.map((s) => s.monthly));

  // Not fully settled, from overdue up to 30 days out.
  const horizon = addDays(today, 30);
  const upcoming: Occurrence[] = [...overdue, ...schedule(active, paid, mStart, horizon)].filter((o) => !o.paid);
  const remindUntil = addDays(today, data.settings.remindDaysBefore);
  const alerts = upcoming.filter((o) => o.date.getTime() <= remindUntil.getTime());

  // Balance at the end of each of the next 6 months, if the plan holds.
  const forecast: ForecastPoint[] = [{ label: 'Today', balance, income: 0, expense: 0 }];
  let running = balance;
  for (let i = 0; i < 6; i++) {
    const from = i === 0 ? mStart : addMonths(today, i);
    const list = i === 0 ? pendingThisMonth : schedule(active, paid, from, endOfMonth(from)).filter((o) => !o.paid);
    const inc = remainingOf(list.filter((o) => o.r.kind === 'income'));
    const exp = remainingOf(list.filter((o) => o.r.kind === 'expense'));
    running += inc - exp;
    forecast.push({ label: `End ${fmtMonthShort(from)}`, balance: running, income: inc, expense: exp });
  }

  return {
    today,
    balance,
    savingsPot,
    thisMonth,
    pendingIncome,
    pendingExpense,
    received,
    passiveReceived,
    spent,
    savedThisMonth,
    projectedEOM,
    owedToMe,
    owedByMe,
    repeatingIncomeLeft,
    repeatingExpenseLeft,
    expectedAll,
    netWorth: expectedAll + savingsPot,
    monthlyIncome,
    monthlyPassive,
    monthlyExpense,
    subs,
    monthlySubs,
    subsCount: subs.length,
    upcoming,
    alerts,
    forecast,
    monthTx,
    paid,
  };
}

export type Finance = ReturnType<typeof computeFinance>;

export interface CategoryTotal {
  category: string;
  amount: number;
  share: number;
}

export function categoryTotals(txs: Transaction[], kind: 'income' | 'expense'): CategoryTotal[] {
  const m = new Map<string, number>();
  for (const x of txs) if (x.kind === kind) m.set(x.category, (m.get(x.category) ?? 0) + x.amount);
  const total = sum([...m.values()]);
  return [...m.entries()]
    .map(([category, amount]) => ({ category, amount, share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export interface MonthTotal {
  key: string;
  label: string;
  longLabel: string;
  income: number;
  passive: number;
  expense: number;
  net: number;
}

/** Income and expense per month for the last n months (oldest first). Net = what was saved. */
export function monthlyTotals(txs: Transaction[], n: number, today = todayDate()): MonthTotal[] {
  const out: MonthTotal[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = addMonths(today, -i);
    const mt = txInMonth(txs, d);
    const income = sum(mt.filter((x) => x.kind === 'income').map((x) => x.amount));
    const passive = sum(mt.filter((x) => x.kind === 'income' && x.passive).map((x) => x.amount));
    const expense = sum(mt.filter((x) => x.kind === 'expense').map((x) => x.amount));
    out.push({
      key: monthKey(d),
      label: fmtMonthShort(d),
      longLabel: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
      income,
      passive,
      expense,
      net: income - expense,
    });
  }
  return out;
}

/** Newest first. ISO dates sort correctly as strings, which stays fast with many thousands of rows. */
export const byDateDesc = (a: { date: string; id: string }, b: { date: string; id: string }) =>
  a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : a.id > b.id ? -1 : 0;

export type Period = 'week' | 'month' | '30d';

export interface PeriodTotals {
  period: Period;
  from: Date;
  to: Date;
  /** Already arrived in this period (from transactions). */
  received: number;
  receivedPassive: number;
  /** Still to come by the end of the period, overdue included. */
  regularIn: number;
  passiveIn: number;
  owedIn: number;
  billsOut: number;
  owedOut: number;
  comingIn: number;
  goingOut: number;
  /** All income for the period: already received plus still to come. */
  totalIn: number;
  /** What's still to come minus what's still to go out. */
  net: number;
  /** Balance once everything in the period has happened. */
  balanceAfter: number;
  itemsIn: number;
  itemsOut: number;
}

/** Monday-to-Sunday week containing the date. */
export const startOfWeek = (d: Date) => addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7));

export function periodRange(period: Period, today: Date): { from: Date; to: Date } {
  if (period === 'week') {
    const from = startOfWeek(today);
    return { from, to: addDays(from, 6) };
  }
  if (period === 'month') return { from: startOfMonth(today), to: endOfMonth(today) };
  return { from: new Date(today.getFullYear(), today.getMonth(), today.getDate()), to: addDays(today, 30) };
}

/**
 * Everything coming in and going out in a period: what already arrived, plus every
 * unpaid due date up to the period's end (salary, passive income, money owed both ways),
 * including anything overdue, since that money is still expected.
 */
export function periodTotals(data: AppData, today: Date, period: Period): PeriodTotals {
  const { from, to } = periodRange(period, today);
  const paid = paidAmounts(data.transactions);
  const active = data.recurring.filter((r) => r.active);
  // Overdue repeating items count from the start of this month; overdue one-time items from any date.
  const scanFrom = new Date(Math.min(from.getTime(), startOfMonth(today).getTime()));
  const due = [...overdueOnce(active, paid, scanFrom), ...schedule(active, paid, scanFrom, to)].filter((o) => !o.paid);

  const fromIso = toISO(from);
  const toIso = toISO(to);
  const inPeriod = data.transactions.filter((t) => t.kind === 'income' && t.date >= fromIso && t.date <= toIso);
  const received = sum(inPeriod.map((t) => t.amount));
  const receivedPassive = sum(inPeriod.filter((t) => t.passive).map((t) => t.amount));

  const inc = due.filter((o) => o.r.kind === 'income');
  const out = due.filter((o) => o.r.kind === 'expense');
  const regularIn = remainingOf(inc.filter((o) => !isOnce(o.r) && !o.r.passive));
  const passiveIn = remainingOf(inc.filter((o) => !isOnce(o.r) && o.r.passive));
  const owedIn = remainingOf(inc.filter((o) => isOnce(o.r)));
  const billsOut = remainingOf(out.filter((o) => !isOnce(o.r)));
  const owedOut = remainingOf(out.filter((o) => isOnce(o.r)));
  const comingIn = regularIn + passiveIn + owedIn;
  const goingOut = billsOut + owedOut;
  return {
    period,
    from,
    to,
    received,
    receivedPassive,
    regularIn,
    passiveIn,
    owedIn,
    billsOut,
    owedOut,
    comingIn,
    goingOut,
    totalIn: received + comingIn,
    net: comingIn - goingOut,
    balanceAfter: balanceOf(data) + comingIn - goingOut,
    itemsIn: inc.length,
    itemsOut: out.length,
  };
}
