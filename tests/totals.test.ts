import { describe, expect, it } from 'vitest';
import { parseISO, toISO } from '../src/lib/dates';
import { periodRange, periodTotals } from '../src/lib/finance';
import * as ops from '../src/lib/ops';
import { emptyData } from '../src/lib/store';
import type { AppData, Recurring } from '../src/lib/types';

type NewRec = Omit<Recurring, 'id' | 'updatedAt'>;
const rec = (r: Partial<NewRec> & Pick<NewRec, 'kind' | 'name' | 'amount' | 'frequency' | 'startDate'>): NewRec => ({ category: 'Other', active: true, ...r });

// Wednesday 10 March 2027: the week is Mon 8 to Sun 14 March.
const today = parseISO('2027-03-10');

function data(): AppData {
  let d = ops.setBalance(emptyData(), 10_000);
  d = ops.addRecurring(d, rec({ kind: 'income', name: 'Salary', amount: 50_000, frequency: 'monthly', startDate: '2027-01-12' }));
  d = ops.addRecurring(d, rec({ kind: 'income', name: 'Rent from flat', amount: 8_000, frequency: 'monthly', startDate: '2027-01-25', passive: true }));
  d = ops.addRecurring(d, rec({ kind: 'income', name: 'Old invoice', amount: 5_000, frequency: 'once', startDate: '2027-03-01' }));
  d = ops.addRecurring(d, rec({ kind: 'income', name: 'New invoice', amount: 7_000, frequency: 'once', startDate: '2027-03-20' }));
  d = ops.addRecurring(d, rec({ kind: 'expense', name: 'Internet', amount: 2_000, frequency: 'monthly', startDate: '2027-01-09' }));
  d = ops.addRecurring(d, rec({ kind: 'expense', name: 'Loan from friend', amount: 3_000, frequency: 'once', startDate: '2027-04-02' }));
  const internet = d.recurring.find((r) => r.name === 'Internet')!;
  d = ops.addTransaction(d, { kind: 'expense', amount: 500, date: '2027-03-09', category: 'Other', note: 'part', recurringId: internet.id, forDate: '2027-03-09' });
  d = ops.addTransaction(d, { kind: 'income', amount: 4_000, date: '2027-03-02', category: 'Other', note: 'gig' });
  d = ops.addTransaction(d, { kind: 'income', amount: 1_000, date: '2027-03-08', category: 'Other', note: 'dividend', passive: true });
  return d;
}

describe('totals for a week, a month and 30 days', () => {
  it('works out the period dates', () => {
    const w = periodRange('week', today);
    expect([toISO(w.from), toISO(w.to)]).toEqual(['2027-03-08', '2027-03-14']);
    const m = periodRange('month', today);
    expect([toISO(m.from), toISO(m.to)]).toEqual(['2027-03-01', '2027-03-31']);
    const n = periodRange('30d', today);
    expect([toISO(n.from), toISO(n.to)]).toEqual(['2027-03-10', '2027-04-09']);
    // A Sunday belongs to the week that started on the Monday before.
    expect(toISO(periodRange('week', parseISO('2027-03-14')).from)).toBe('2027-03-08');
  });

  it('this week: salary, the overdue invoice, and what is left of the part-paid bill', () => {
    const t = periodTotals(data(), today, 'week');
    expect(t).toMatchObject({ received: 1_000, receivedPassive: 1_000, regularIn: 50_000, passiveIn: 0, owedIn: 5_000, billsOut: 1_500, owedOut: 0 });
    expect(t.comingIn).toBe(55_000);
    expect(t.net).toBe(53_500);
    expect(t.totalIn).toBe(56_000);
  });

  it('this month adds the passive rent and the later invoice', () => {
    const t = periodTotals(data(), today, 'month');
    expect(t).toMatchObject({ received: 5_000, receivedPassive: 1_000, regularIn: 50_000, passiveIn: 8_000, owedIn: 12_000, billsOut: 1_500, owedOut: 0 });
    expect(t.totalIn).toBe(75_000);
  });

  it('next 30 days reaches into April: next bill and the money I owe', () => {
    const d = data();
    const t = periodTotals(d, today, '30d');
    expect(t).toMatchObject({ received: 0, regularIn: 50_000, passiveIn: 8_000, owedIn: 12_000, billsOut: 3_500, owedOut: 3_000 });
    expect(t.balanceAfter).toBe(ops.balanceOf(d) + 70_000 - 6_500);
  });

  it('paid items drop out', () => {
    let d = data();
    const salary = d.recurring.find((r) => r.name === 'Salary')!;
    d = ops.addTransaction(d, { kind: 'income', amount: 50_000, date: '2027-03-10', category: 'Other', note: '', recurringId: salary.id, forDate: '2027-03-12' });
    const t = periodTotals(d, today, 'week');
    expect(t.regularIn).toBe(0);
    expect(t.received).toBe(51_000);
    expect(t.totalIn).toBe(56_000);
  });
});
