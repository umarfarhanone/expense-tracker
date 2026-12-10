import type { AppData, Goal, Recurring, SavingsMove, Settings, Transaction } from './types';

/** Pure data operations. The store applies these; tests call them directly. */

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Strictly increasing timestamps, so two edits in the same millisecond still order correctly. */
let last = 0;
export function now(): number {
  const t = Date.now();
  last = t > last ? t : last + 1;
  return last;
}

type New<T> = Omit<T, 'id' | 'updatedAt'>;

export function netOf(txs: Transaction[]): number {
  let n = 0;
  for (const x of txs) n += x.kind === 'income' ? x.amount : -x.amount;
  return n;
}

export const savingsTotal = (d: AppData) => d.savings.reduce((a, s) => a + s.amount, 0);

/** Money in the account: what you can spend. Savings moved aside are not included. */
export const balanceOf = (d: AppData) => d.settings.balanceAdjustment + netOf(d.transactions) - savingsTotal(d);

const tomb = (d: AppData, ids: string[]) => {
  const t = now();
  const deleted = { ...d.deleted };
  for (const id of ids) deleted[id] = t;
  return deleted;
};

/* ---------- planned items ---------- */

export const addRecurring = (d: AppData, r: New<Recurring>): AppData => ({ ...d, recurring: [...d.recurring, { ...r, id: uid(), updatedAt: now() }] });

export const updateRecurring = (d: AppData, r: Recurring): AppData => ({
  ...d,
  recurring: d.recurring.map((x) => (x.id === r.id ? { ...r, updatedAt: now() } : x)),
});

export function deleteRecurring(d: AppData, id: string): AppData {
  const t = now();
  return {
    ...d,
    recurring: d.recurring.filter((x) => x.id !== id),
    // Keep the history, just detach it from the deleted plan.
    transactions: d.transactions.map((x) => (x.recurringId === id ? { ...x, recurringId: undefined, forDate: undefined, updatedAt: t } : x)),
    deleted: tomb(d, [id]),
  };
}

/** How much has been paid so far towards one due date of a planned item. */
export function paidFor(d: AppData, recurringId: string, forDate: string): number {
  let s = 0;
  for (const x of d.transactions) if (x.recurringId === recurringId && x.forDate === forDate) s += x.amount;
  return s;
}

/* ---------- transactions ---------- */

export function addTransaction(d: AppData, t: New<Transaction>): AppData {
  if (t.recurringId && t.forDate) {
    // A due date that is already fully settled can't be paid again (double tap).
    const r = d.recurring.find((x) => x.id === t.recurringId);
    if (r && paidFor(d, t.recurringId, t.forDate) >= r.amount) return d;
  }
  return { ...d, transactions: [...d.transactions, { ...t, id: uid(), updatedAt: now() }] };
}

export const updateTransaction = (d: AppData, t: Transaction): AppData => ({
  ...d,
  transactions: d.transactions.map((x) => (x.id === t.id ? { ...t, updatedAt: now() } : x)),
});

export const deleteTransaction = (d: AppData, id: string): AppData => ({
  ...d,
  transactions: d.transactions.filter((x) => x.id !== id),
  deleted: tomb(d, [id]),
});

/* ---------- savings ---------- */

export const addSavingsMove = (d: AppData, s: New<SavingsMove>): AppData => ({ ...d, savings: [...d.savings, { ...s, id: uid(), updatedAt: now() }] });

export const updateSavingsMove = (d: AppData, s: SavingsMove): AppData => ({
  ...d,
  savings: d.savings.map((x) => (x.id === s.id ? { ...s, updatedAt: now() } : x)),
});

export const deleteSavingsMove = (d: AppData, id: string): AppData => ({ ...d, savings: d.savings.filter((x) => x.id !== id), deleted: tomb(d, [id]) });

export const addGoal = (d: AppData, g: New<Goal>): AppData => ({ ...d, goals: [...d.goals, { ...g, id: uid(), updatedAt: now() }] });

export const updateGoal = (d: AppData, g: Goal): AppData => ({ ...d, goals: d.goals.map((x) => (x.id === g.id ? { ...g, updatedAt: now() } : x)) });

/** Deleting a goal keeps the money in savings; it just becomes general savings. */
export function deleteGoal(d: AppData, id: string): AppData {
  const t = now();
  return {
    ...d,
    goals: d.goals.filter((x) => x.id !== id),
    savings: d.savings.map((x) => (x.goalId === id ? { ...x, goalId: undefined, updatedAt: t } : x)),
    deleted: tomb(d, [id]),
  };
}

export const goalSaved = (d: AppData, goalId: string) => d.savings.reduce((a, s) => a + (s.goalId === goalId ? s.amount : 0), 0);

/* ---------- settings & whole-data ---------- */

/** Makes the tracked balance equal `amount` without touching history. */
export const setBalance = (d: AppData, amount: number): AppData => ({
  ...d,
  settings: { ...d.settings, balanceAdjustment: amount - netOf(d.transactions) + savingsTotal(d), updatedAt: now() },
});

export const updateSettings = (d: AppData, p: Partial<Settings>): AppData => ({ ...d, settings: { ...d.settings, ...p, updatedAt: now() } });

/**
 * Replaces everything (restore backup, load sample, erase). Current items are marked deleted so the
 * change also reaches other devices; incoming items are stamped as new edits.
 */
export function replaceAll(d: AppData, next: AppData): AppData {
  const keep = new Set([...next.recurring, ...next.transactions, ...next.savings, ...next.goals].map((x) => x.id));
  const gone = [...d.recurring, ...d.transactions, ...d.savings, ...d.goals].map((x) => x.id).filter((id) => !keep.has(id));
  const deleted = tomb(d, gone);
  for (const id of keep) delete deleted[id];
  const t = now();
  const stamp = <T extends { updatedAt: number }>(xs: T[]) => xs.map((x) => ({ ...x, updatedAt: t }));
  return {
    version: 2,
    recurring: stamp(next.recurring),
    transactions: stamp(next.transactions),
    savings: stamp(next.savings),
    goals: stamp(next.goals),
    settings: { ...next.settings, updatedAt: t },
    deleted,
  };
}
