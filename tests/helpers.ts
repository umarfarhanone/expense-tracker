import { categoriesFor } from '../src/lib/categories';
import { toISO } from '../src/lib/dates';
import * as ops from '../src/lib/ops';
import { emptyData } from '../src/lib/store';
import type { AppData, Frequency, Kind, Recurring } from '../src/lib/types';

/** Each run uses a different seed unless TEST_SEED is set, so repeated runs cover different data. */
export const SEED = Number(process.env.TEST_SEED ?? Math.floor(Math.random() * 1e9));

export function makeRng(seed: number) {
  let s = seed >>> 0 || 1;
  const next = () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)],
    chance: (p: number) => next() < p,
  };
}
export type Rng = ReturnType<typeof makeRng>;

const FREQS: Frequency[] = ['monthly', 'monthly', 'monthly', 'weekly', 'yearly', 'once', 'once'];

/** Random date, biased toward month-end days (29/30/31) and leap days, where date bugs hide. */
export function randomDate(rng: Rng, fromYear = 2024, toYear = 2030): Date {
  const y = rng.int(fromYear, toYear);
  const m = rng.int(0, 11);
  const dim = new Date(y, m + 1, 0).getDate();
  const d = rng.chance(0.35) ? rng.int(Math.max(1, dim - 3), dim) : rng.int(1, dim);
  return new Date(y, m, d);
}

export type NewRecurring = Omit<Recurring, 'id' | 'updatedAt'>;

export function randomRecurring(rng: Rng, around: Date): NewRecurring {
  const kind: Kind = rng.chance(0.35) ? 'income' : 'expense';
  const start = randomDate(rng, around.getFullYear() - 2, around.getFullYear() + 1);
  const frequency = rng.pick(FREQS);
  const hasEnd = frequency !== 'once' && rng.chance(0.2);
  const end = new Date(start.getFullYear() + rng.int(0, 3), rng.int(0, 11), rng.int(1, 28));
  return {
    kind,
    name: `Item ${rng.int(1, 9999)}`,
    amount: rng.chance(0.05) ? rng.int(1, 9) : rng.int(100, 300000),
    frequency,
    startDate: toISO(start),
    endDate: hasEnd && end >= start ? toISO(end) : undefined,
    category: rng.pick(categoriesFor(kind)),
    active: rng.chance(0.9),
    person: frequency === 'once' && rng.chance(0.8) ? `Person ${rng.int(1, 50)}` : undefined,
    passive: kind === 'income' && rng.chance(0.3) ? true : undefined,
  };
}

/** A random but valid dataset, including part-payments, savings and goals. */
export function randomData(rng: Rng, today: Date, nRecurring = rng.int(0, 25), nTx = rng.int(0, 600)): AppData {
  let d = emptyData();
  for (let i = 0; i < nRecurring; i++) d = ops.addRecurring(d, randomRecurring(rng, today));
  for (let i = 0; i < nTx; i++) {
    const kind: Kind = rng.chance(0.2) ? 'income' : 'expense';
    const date = randomDate(rng, today.getFullYear() - 1, today.getFullYear());
    const linked = d.recurring.length && rng.chance(0.3) ? rng.pick(d.recurring) : undefined;
    d = ops.addTransaction(d, {
      kind: linked?.kind ?? kind,
      // Linked payments are sometimes partial.
      amount: linked ? (rng.chance(0.7) ? linked.amount : rng.int(1, linked.amount)) : rng.int(1, 200000),
      date: toISO(date),
      category: linked?.category ?? rng.pick(categoriesFor(kind)),
      note: rng.chance(0.5) ? `Note ${i} ✓ ünïcode` : '',
      recurringId: linked?.id,
      forDate: linked ? (linked.frequency === 'once' ? linked.startDate : toISO(date)) : undefined,
      passive: kind === 'income' && rng.chance(0.2) ? true : undefined,
    });
  }
  for (let i = rng.int(0, 3); i > 0; i--) d = ops.addGoal(d, { name: `Goal ${i}`, target: rng.int(1000, 900000), deadline: rng.chance(0.6) ? toISO(randomDate(rng, today.getFullYear(), today.getFullYear() + 2)) : undefined });
  for (let i = rng.int(0, 12); i > 0; i--) {
    d = ops.addSavingsMove(d, {
      date: toISO(randomDate(rng, today.getFullYear() - 1, today.getFullYear())),
      amount: rng.chance(0.8) ? rng.int(100, 90000) : -rng.int(100, 20000),
      goalId: d.goals.length && rng.chance(0.5) ? rng.pick(d.goals).id : undefined,
      note: '',
    });
  }
  return ops.setBalance(d, rng.int(-50000, 2_000_000));
}

/** One random user action, the way the app's buttons would do it. */
export function randomOp(rng: Rng, d: AppData, today: Date): AppData {
  const iso = toISO(today);
  const roll = rng.int(0, 13);
  switch (roll) {
    case 0: case 1: case 2: {
      const kind: Kind = rng.chance(0.15) ? 'income' : 'expense';
      return ops.addTransaction(d, { kind, amount: rng.int(10, 30000), date: iso, category: rng.pick(categoriesFor(kind)), note: `op ${rng.int(1, 1e6)}` });
    }
    case 3: return ops.addRecurring(d, randomRecurring(rng, today));
    case 4: return d.recurring.length ? ops.updateRecurring(d, { ...rng.pick(d.recurring), amount: rng.int(50, 90000) }) : d;
    case 5: return d.recurring.length ? ops.deleteRecurring(d, rng.pick(d.recurring).id) : d;
    case 6: return d.transactions.length ? ops.updateTransaction(d, { ...rng.pick(d.transactions), note: `edit ${rng.int(1, 1e6)}` }) : d;
    case 7: return d.transactions.length ? ops.deleteTransaction(d, rng.pick(d.transactions).id) : d;
    case 8: return ops.addSavingsMove(d, { date: iso, amount: rng.int(100, 50000), goalId: d.goals.length && rng.chance(0.5) ? rng.pick(d.goals).id : undefined, note: '' });
    case 9: return ops.addGoal(d, { name: `G${rng.int(1, 999)}`, target: rng.int(1000, 500000) });
    case 10: return d.goals.length ? ops.deleteGoal(d, rng.pick(d.goals).id) : d;
    case 11: return ops.setBalance(d, rng.int(0, 2_000_000));
    case 12: {
      const r = d.recurring.find((x) => x.frequency === 'once' && x.active);
      return r ? ops.addTransaction(d, { kind: r.kind, amount: rng.int(1, r.amount), date: iso, category: r.category, note: 'part', recurringId: r.id, forDate: r.startDate }) : d;
    }
    default: return d.savings.length ? ops.deleteSavingsMove(d, rng.pick(d.savings).id) : d;
  }
}
