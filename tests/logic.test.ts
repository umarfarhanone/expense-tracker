import { describe, expect, it } from 'vitest';
import { categoriesFor } from '../src/lib/categories';
import { addDays, daysInMonth, diffDays, endOfMonth, parseISO, startOfMonth, toISO } from '../src/lib/dates';
import { categoryTotals, computeFinance, monthlyTotals } from '../src/lib/finance';
import { fmt, fmtCompact } from '../src/lib/money';
import * as ops from '../src/lib/ops';
import { sampleData } from '../src/lib/sample';
import { isValidISO, sanitize } from '../src/lib/sanitize';
import { nextDue, occurrences, paidAmounts } from '../src/lib/schedule';
import { emptyData } from '../src/lib/store';
import type { AppData, Recurring } from '../src/lib/types';
import { makeRng, randomData, randomDate, randomRecurring, SEED } from './helpers';

console.log(`logic tests: seed ${SEED} (re-run the same data with TEST_SEED=${SEED})`);

const t = (d: Date) => d.getTime();

/** The schedule rule, checked one calendar day at a time: slow but obviously right. */
function bruteForce(r: Recurring, from: Date, to: Date): string[] {
  const start = parseISO(r.startDate);
  const end = r.endDate ? parseISO(r.endDate) : null;
  const out: string[] = [];
  for (let d = from; t(d) <= t(to); d = addDays(d, 1)) {
    if (t(d) < t(start) || (end && t(d) > t(end))) continue;
    const dim = daysInMonth(d.getFullYear(), d.getMonth());
    let hit = false;
    switch (r.frequency) {
      case 'once': hit = t(d) === t(start); break;
      case 'weekly': hit = diffDays(d, start) % 7 === 0; break;
      case 'monthly': hit = d.getDate() === Math.min(start.getDate(), dim); break;
      case 'yearly': hit = d.getMonth() === start.getMonth() && d.getDate() === Math.min(start.getDate(), dim); break;
    }
    if (hit) out.push(toISO(d));
  }
  return out;
}

function expectFinite(obj: Record<string, unknown>, path = '') {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'number') expect(Number.isFinite(v), `${path}${k} = ${v}`).toBe(true);
  }
}

const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

function checkInvariants(data: AppData, today: Date) {
  const balance = ops.balanceOf(data);
  const f = computeFinance(data, today);
  expectFinite(f as unknown as Record<string, unknown>);
  expect(f.balance).toBe(balance);
  close(f.balance, data.settings.balanceAdjustment + ops.netOf(data.transactions) - data.savings.reduce((a, s) => a + s.amount, 0));
  close(f.savingsPot, data.savings.reduce((a, s) => a + s.amount, 0));
  close(f.projectedEOM, f.balance + f.pendingIncome - f.pendingExpense);
  close(f.expectedAll, f.balance + f.owedToMe - f.owedByMe + f.repeatingIncomeLeft - f.repeatingExpenseLeft);
  close(f.netWorth, f.expectedAll + f.savingsPot);
  for (const v of [f.pendingIncome, f.pendingExpense, f.owedToMe, f.owedByMe, f.repeatingIncomeLeft, f.repeatingExpenseLeft, f.monthlyPassive]) expect(v).toBeGreaterThanOrEqual(0);
  expect(f.monthlyPassive).toBeLessThanOrEqual(f.monthlyIncome + 1e-6);
  expect(f.passiveReceived).toBeLessThanOrEqual(f.received + 1e-6);

  const mStart = startOfMonth(today);
  const mEnd = endOfMonth(today);
  const overdueOnce = (o: (typeof f.thisMonth)[number]) => o.r.frequency === 'once' && t(o.date) < t(mStart) && !o.paid;
  for (const o of f.thisMonth) {
    expect(overdueOnce(o) || (t(o.date) >= t(mStart) && t(o.date) <= t(mEnd))).toBe(true);
    expect(o.r.active).toBe(true);
    expect(o.remaining).toBeGreaterThanOrEqual(0);
    close(o.remaining, Math.max(0, o.r.amount - o.paidAmount));
  }
  const horizon = addDays(today, 30);
  for (const o of f.upcoming) {
    expect(o.paid).toBe(false);
    expect(o.remaining).toBeGreaterThan(0);
    expect(overdueOnce(o) || (t(o.date) >= t(mStart) && t(o.date) <= t(horizon))).toBe(true);
  }
  for (const o of f.alerts) expect(f.upcoming).toContain(o);

  expect(f.forecast).toHaveLength(7);
  expect(f.forecast[0].balance).toBe(balance);
  close(f.forecast[1].balance, f.projectedEOM);
  for (const p of f.forecast) expectFinite(p as unknown as Record<string, unknown>);

  const months = monthlyTotals(data.transactions, 12, today);
  expect(months).toHaveLength(12);
  for (const m of months) expect(m.net).toBe(m.income - m.expense);

  const cats = categoryTotals(f.monthTx, 'expense');
  if (cats.length) expect(Math.abs(cats.reduce((a, c) => a + c.share, 0) - 1)).toBeLessThan(1e-9);

  // Formatting never produces NaN or "undefined".
  for (const n of [balance, f.projectedEOM, f.monthlySubs]) {
    expect(fmt(n)).not.toMatch(/NaN|undefined|Infinity/);
    expect(fmtCompact(n)).not.toMatch(/NaN|undefined|Infinity/);
  }
  return f;
}

describe('schedule', () => {
  it('matches a day-by-day check for thousands of random plans', () => {
    const rng = makeRng(SEED);
    for (let i = 0; i < 3000; i++) {
      const r = { ...randomRecurring(rng, new Date(2027, 0, 1)), id: `r${i}` };
      const from = randomDate(rng, 2024, 2028);
      const to = addDays(from, rng.int(0, 800));
      const got = occurrences(r, from, to).map(toISO);
      expect(got, `${JSON.stringify(r)} ${toISO(from)}..${toISO(to)}`).toEqual(bruteForce(r, from, to));
    }
  });

  it('handles month ends: the 31st falls on Feb 28/29, Apr 30', () => {
    const r: Recurring = { id: 'x', kind: 'expense', name: 'Rent', amount: 1, frequency: 'monthly', startDate: '2027-01-31', category: 'Other', active: true };
    expect(occurrences(r, new Date(2027, 0, 1), new Date(2028, 3, 30)).map(toISO)).toEqual([
      '2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30', '2027-07-31', '2027-08-31',
      '2027-09-30', '2027-10-31', '2027-11-30', '2027-12-31', '2028-01-31', '2028-02-29', '2028-03-31', '2028-04-30',
    ]);
    const leap: Recurring = { ...r, frequency: 'yearly', startDate: '2028-02-29' };
    expect(occurrences(leap, new Date(2028, 0, 1), new Date(2033, 0, 1)).map(toISO)).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
  });

  it('nextDue skips paid dates and stops at the end date', () => {
    const r: Recurring = { id: 'n', updatedAt: 1, kind: 'expense', name: 'Bill', amount: 5, frequency: 'monthly', startDate: '2027-01-10', endDate: '2027-03-10', category: 'Other', active: true };
    const paid = paidAmounts([{ id: '1', updatedAt: 1, kind: 'expense', amount: 5, date: '2027-01-10', category: 'Other', note: '', recurringId: 'n', forDate: '2027-01-10' }]);
    expect(toISO(nextDue(r, paid, new Date(2027, 0, 1))!)).toBe('2027-02-10');
    expect(nextDue(r, paid, new Date(2027, 2, 11))).toBeNull();
  });
});

describe('five years of daily use', () => {
  it('keeps every number consistent every single day', () => {
    const rng = makeRng(SEED + 1);
    let data = ops.setBalance(emptyData(), 250000);
    const start = new Date(2026, 0, 1);
    for (let i = 0; i < 8; i++) data = ops.addRecurring(data, randomRecurring(rng, start));

    const DAYS = 5 * 365 + 1;
    let maxComputeMs = 0;
    let doubleTaps = 0;
    for (let day = 0; day < DAYS; day++) {
      const today = addDays(start, day);
      const iso = toISO(today);
      const f = computeFinance(data, today);

      // Settle what is due (most on time, some late, some in parts, some double-tapped).
      for (const o of f.upcoming) {
        if (t(o.date) > t(today) || !rng.chance(0.85)) continue;
        const amount = rng.chance(0.15) ? rng.int(1, o.remaining) : o.remaining;
        const tx = { kind: o.r.kind, amount, date: iso, category: o.r.category, note: o.r.name, recurringId: o.r.id, forDate: o.iso };
        if (amount < o.remaining) { data = ops.addTransaction(data, tx); continue; }
        data = ops.addTransaction(data, tx);
        if (rng.chance(0.05)) {
          const before = data.transactions.length;
          data = ops.addTransaction(data, tx); // double tap must not add a second one
          expect(data.transactions.length).toBe(before);
          doubleTaps++;
        }
      }

      // Everyday spending and the odd income.
      for (let k = rng.int(0, 6); k > 0; k--) {
        const kind = rng.chance(0.08) ? 'income' : 'expense';
        data = ops.addTransaction(data, { kind, amount: rng.int(50, 25000), date: iso, category: rng.pick(categoriesFor(kind)), note: rng.chance(0.6) ? 'Something' : '' });
      }

      // Occasional changes to the plan and history.
      if (rng.chance(0.02)) data = ops.addRecurring(data, randomRecurring(rng, today));
      if (data.recurring.length && rng.chance(0.01)) { const r = rng.pick(data.recurring); data = ops.updateRecurring(data, { ...r, active: !r.active }); }
      if (data.recurring.length && rng.chance(0.01)) { const r = rng.pick(data.recurring); data = ops.updateRecurring(data, { ...r, amount: rng.int(100, 90000) }); }
      if (data.recurring.length && rng.chance(0.005)) data = ops.deleteRecurring(data, rng.pick(data.recurring).id);
      if (day % 30 === 1) data = ops.addSavingsMove(data, { date: iso, amount: rng.int(1000, 40000), note: 'Monthly savings', goalId: data.goals[0]?.id });
      if (rng.chance(0.003)) data = ops.addGoal(data, { name: 'Goal', target: rng.int(10000, 500000) });
      if (rng.chance(0.004) && f.savingsPot > 100) data = ops.addSavingsMove(data, { date: iso, amount: -rng.int(1, Math.floor(f.savingsPot)), note: 'Withdraw' });
      if (data.transactions.length && rng.chance(0.03)) data = ops.deleteTransaction(data, rng.pick(data.transactions).id);
      if (data.transactions.length && rng.chance(0.03)) { const x = rng.pick(data.transactions); data = ops.updateTransaction(data, { ...x, amount: rng.int(1, 50000), note: 'edited' }); }
      if (rng.chance(0.004)) {
        const target = rng.int(-20000, 3_000_000);
        data = ops.setBalance(data, target);
        expect(ops.balanceOf(data)).toBe(target);
      }

      const t0 = performance.now();
      checkInvariants(data, today);
      maxComputeMs = Math.max(maxComputeMs, performance.now() - t0);

      // Monthly: saving and loading (backup / reload) gives back exactly the same data.
      if (day % 30 === 0) expect(sanitize(JSON.parse(JSON.stringify(data)))).toEqual(JSON.parse(JSON.stringify(data)));
    }

    const bytes = JSON.stringify(data).length;
    console.log(
      `5-year simulation: ${data.transactions.length} transactions, ${data.recurring.length} plans, ` +
        `${(bytes / 1024 / 1024).toFixed(2)} MB saved, slowest daily recompute ${maxComputeMs.toFixed(1)} ms, ${doubleTaps} double taps blocked`,
    );
    expect(maxComputeMs).toBeLessThan(500);
  });
});

describe('random datasets on random days', () => {
  it('never produces an invalid number (2,000 combinations)', () => {
    const rng = makeRng(SEED + 2);
    for (let i = 0; i < 2000; i++) {
      const today = randomDate(rng, 2025, 2032);
      checkInvariants(randomData(rng, today, rng.int(0, 15), rng.int(0, 120)), today);
    }
  });

  it('sample data is valid on every day of a year', () => {
    const data = sampleData();
    const base = new Date();
    for (let i = 0; i < 366; i++) checkInvariants(data, addDays(base, i));
  });
});

describe('saved data and backups', () => {
  it('never crashes on garbage and only returns valid data', () => {
    const rng = makeRng(SEED + 3);
    const junk = () => rng.pick<unknown>([null, undefined, 0, -1, NaN, Infinity, '', 'x', '2027-02-30', '2027-13-01', {}, [], true, 1e30, '1900-01-01', '2027-01-01']);
    for (let i = 0; i < 5000; i++) {
      const good = randomData(rng, new Date(2027, 5, 1), rng.int(0, 5), rng.int(0, 10)) as unknown as Record<string, unknown>;
      const mangled: Record<string, unknown> = JSON.parse(JSON.stringify(good));
      // Corrupt random fields at random depths.
      for (let k = rng.int(1, 6); k > 0; k--) {
        const which = rng.pick(['recurring', 'transactions', 'settings', 'version', 'root']);
        if (which === 'root') mangled[rng.pick(['recurring', 'transactions', 'settings'])] = junk();
        else if (which === 'version') mangled.version = junk();
        else if (which === 'settings') {
          if (mangled.settings && typeof mangled.settings === 'object') (mangled.settings as Record<string, unknown>)[rng.pick(['theme', 'userName', 'balanceAdjustment'])] = junk();
        }
        else {
          const arr = mangled[which];
          if (Array.isArray(arr) && arr.length) {
            const item = rng.pick(arr);
            if (item && typeof item === 'object') (item as Record<string, unknown>)[rng.pick(['id', 'kind', 'amount', 'date', 'startDate', 'endDate', 'frequency', 'category', 'note', 'recurringId', 'forDate', 'active'])] = junk();
            else arr.push(junk());
          }
        }
      }
      const out = sanitize(mangled);
      if (out === null) continue;
      const again = sanitize(JSON.parse(JSON.stringify(out)));
      expect(again).toEqual(JSON.parse(JSON.stringify(out)));
      for (const r of out.recurring) expect(isValidISO(r.startDate)).toBe(true);
      for (const x of out.transactions) {
        expect(isValidISO(x.date)).toBe(true);
        expect(Number.isFinite(x.amount)).toBe(true);
      }
      expect(new Set([...out.recurring, ...out.transactions].map((x) => x.id)).size).toBe(out.recurring.length + out.transactions.length);
      checkInvariants(out, new Date(2027, 5, 15));
    }
  });

  it('reads old version-1 files', () => {
    const v1 = { version: 1, recurring: [{ id: 'a', kind: 'income', name: 'Salary', amount: 1000, frequency: 'monthly', startDate: '2026-01-01', category: 'Salary', active: true }], transactions: [{ id: 'b', kind: 'expense', amount: 50, date: '2026-01-02', category: 'Groceries', note: '' }], settings: { theme: 'dark', userName: 'X', balanceAdjustment: 10 } };
    const out = sanitize(v1)!;
    expect(out.version).toBe(2);
    expect(out.recurring[0].name).toBe('Salary');
    expect(out.savings).toEqual([]);
    expect(ops.balanceOf(out)).toBe(10 - 50);
  });

  it('rejects files that are not backups', () => {
    for (const x of [null, 1, 'hi', [], {}, { version: 3, recurring: [], transactions: [] }, { version: 1 }, { recurring: [], transactions: [] }]) expect(sanitize(x)).toBeNull();
  });
});
