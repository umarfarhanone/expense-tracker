import type { AppData } from './types';

type Item = { id: string; updatedAt: number };

/** JSON with object keys sorted (the database reorders keys), skipping undefined values. */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`)
    .join(',')}}`;
}

/** Deterministic tie-break so merge(a, b) and merge(b, a) give the same result. */
function newer<T extends Item>(a: T, b: T): T {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return stableStringify(a) >= stableStringify(b) ? a : b;
}

function mergeList<T extends Item>(a: T[], b: T[], deleted: Record<string, number>): T[] {
  const m = new Map<string, T>();
  for (const x of [...a, ...b]) {
    const cur = m.get(x.id);
    m.set(x.id, cur ? newer(cur, x) : x);
  }
  return [...m.values()]
    .filter((x) => !(x.id in deleted) || deleted[x.id] < x.updatedAt)
    .sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
}

/**
 * Combines two copies of the data (this device and the cloud) item by item: the most recent edit of
 * each item wins, deletes win over older edits, nothing else is lost. Order-independent and repeatable.
 */
export function merge(a: AppData, b: AppData): AppData {
  const deleted: Record<string, number> = { ...a.deleted };
  for (const [k, v] of Object.entries(b.deleted)) if (!(k in deleted) || v > deleted[k]) deleted[k] = v;
  const settings =
    a.settings.updatedAt !== b.settings.updatedAt
      ? a.settings.updatedAt > b.settings.updatedAt ? a.settings : b.settings
      : stableStringify(a.settings) >= stableStringify(b.settings) ? a.settings : b.settings;
  return {
    version: 2,
    recurring: mergeList(a.recurring, b.recurring, deleted),
    transactions: mergeList(a.transactions, b.transactions, deleted),
    savings: mergeList(a.savings, b.savings, deleted),
    goals: mergeList(a.goals, b.goals, deleted),
    settings,
    deleted: Object.fromEntries(Object.entries(deleted).sort(([p], [q]) => (p < q ? -1 : 1))),
  };
}

/** A stable text form of the data, for "has anything changed?" checks. */
export function canonical(d: AppData): string {
  return stableStringify(merge(d, d));
}
