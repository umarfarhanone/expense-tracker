import type { AppData, Frequency, Goal, Kind, Recurring, SavingsMove, Settings, ThemePref, Transaction } from './types';

const FREQS: Frequency[] = ['monthly', 'weekly', 'yearly', 'once'];
const THEMES: ThemePref[] = ['light', 'dark', 'system'];
export const MAX_AMOUNT = 1_000_000_000_000;

/** A real calendar date between 1900 and 2200, as YYYY-MM-DD. */
export function isValidISO(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(y, m, 0).getDate();
}

const isKind = (k: unknown): k is Kind => k === 'income' || k === 'expense';
/** Same rule as the forms: more than zero, not absurdly large. */
const isAmount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= MAX_AMOUNT;
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);
const optStr = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);
const ts = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

function fallbackId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const DEFAULT_SETTINGS: Settings = { theme: 'system', userName: '', balanceAdjustment: 0, remindDaysBefore: 2, updatedAt: 0 };

const objects = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) as Record<string, unknown>[]) : [];

/**
 * Validates and repairs stored, imported or synced data (and upgrades version 1 data).
 * Broken entries are dropped instead of crashing the app; duplicate ids are re-numbered.
 * Returns null when the input isn't app data at all.
 */
export function sanitize(input: unknown): AppData | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const x = input as Record<string, unknown>;
  if ((x.version !== 1 && x.version !== 2) || !Array.isArray(x.recurring) || !Array.isArray(x.transactions)) return null;

  const seen = new Set<string>();
  const freshId = (id: unknown) => {
    let v = typeof id === 'string' && id ? id : fallbackId();
    while (seen.has(v)) v = fallbackId();
    seen.add(v);
    return v;
  };

  const recurring: Recurring[] = [];
  const recIds = new Map<string, string>();
  for (const r of objects(x.recurring)) {
    if (!isKind(r.kind) || !isAmount(r.amount) || !FREQS.includes(r.frequency as Frequency) || !isValidISO(r.startDate)) continue;
    const id = freshId(r.id);
    if (typeof r.id === 'string') recIds.set(r.id, id);
    recurring.push({
      id,
      updatedAt: ts(r.updatedAt),
      kind: r.kind,
      name: str(r.name, '').trim() || 'Untitled',
      amount: r.amount,
      frequency: r.frequency as Frequency,
      startDate: r.startDate,
      endDate: isValidISO(r.endDate) && r.endDate >= r.startDate ? r.endDate : undefined,
      category: str(r.category, 'Other') || 'Other',
      active: typeof r.active === 'boolean' ? r.active : true,
      note: optStr(r.note),
      person: optStr(r.person),
      passive: r.passive === true ? true : undefined,
    });
  }

  const transactions: Transaction[] = [];
  for (const t of objects(x.transactions)) {
    if (!isKind(t.kind) || !isAmount(t.amount) || !isValidISO(t.date)) continue;
    const linked = typeof t.recurringId === 'string' ? recIds.get(t.recurringId) : undefined;
    transactions.push({
      id: freshId(t.id),
      updatedAt: ts(t.updatedAt),
      kind: t.kind,
      amount: t.amount,
      date: t.date,
      category: str(t.category, 'Other') || 'Other',
      note: str(t.note, ''),
      recurringId: linked,
      forDate: linked && isValidISO(t.forDate) ? t.forDate : undefined,
      passive: t.passive === true ? true : undefined,
    });
  }

  const goals: Goal[] = [];
  const goalIds = new Map<string, string>();
  for (const g of objects(x.goals)) {
    if (!isAmount(g.target)) continue;
    const id = freshId(g.id);
    if (typeof g.id === 'string') goalIds.set(g.id, id);
    goals.push({ id, updatedAt: ts(g.updatedAt), name: str(g.name, '').trim() || 'Goal', target: g.target, deadline: isValidISO(g.deadline) ? g.deadline : undefined });
  }

  const savings: SavingsMove[] = [];
  for (const s of objects(x.savings)) {
    if (typeof s.amount !== 'number' || !Number.isFinite(s.amount) || s.amount === 0 || Math.abs(s.amount) > MAX_AMOUNT || !isValidISO(s.date)) continue;
    savings.push({
      id: freshId(s.id),
      updatedAt: ts(s.updatedAt),
      date: s.date,
      amount: s.amount,
      goalId: typeof s.goalId === 'string' ? goalIds.get(s.goalId) : undefined,
      note: str(s.note, ''),
    });
  }

  const st = (x.settings && typeof x.settings === 'object' ? x.settings : {}) as Partial<Settings>;
  const settings: Settings = {
    theme: THEMES.includes(st.theme as ThemePref) ? (st.theme as ThemePref) : 'system',
    userName: str(st.userName, ''),
    balanceAdjustment: typeof st.balanceAdjustment === 'number' && Number.isFinite(st.balanceAdjustment) ? st.balanceAdjustment : 0,
    remindDaysBefore: typeof st.remindDaysBefore === 'number' && st.remindDaysBefore >= 0 && st.remindDaysBefore <= 30 ? Math.round(st.remindDaysBefore) : 2,
    updatedAt: ts(st.updatedAt),
  };

  const deleted: Record<string, number> = {};
  if (x.deleted && typeof x.deleted === 'object' && !Array.isArray(x.deleted)) {
    for (const [k, v] of Object.entries(x.deleted as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v)) deleted[k] = v;
  }

  return { version: 2, recurring, transactions, savings, goals, settings, deleted };
}
