import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { syncOnce } from '../src/lib/cloud';
import { canonical, merge } from '../src/lib/merge';
import * as ops from '../src/lib/ops';
import { sanitize } from '../src/lib/sanitize';
import { emptyData } from '../src/lib/store';
import type { AppData } from '../src/lib/types';
import { makeRng, randomData, randomOp, SEED } from './helpers';

console.log(`sync tests: seed ${SEED} (re-run the same data with TEST_SEED=${SEED})`);

/** Postgres jsonb does not keep key order: shuffle keys the way a round trip might. */
function jsonbRoundTrip(v: unknown, rng: ReturnType<typeof makeRng>): unknown {
  if (Array.isArray(v)) return v.map((x) => jsonbRoundTrip(x, rng));
  if (v && typeof v === 'object') {
    const entries = Object.entries(v).filter(([, x]) => x !== undefined);
    entries.sort(() => rng.next() - 0.5);
    return Object.fromEntries(entries.map(([k, x]) => [k, jsonbRoundTrip(x, rng)]));
  }
  return v;
}

/**
 * A tiny stand-in for the Supabase table, with the same rules the real one has:
 * one row per user, insert fails with 23505 if it exists, update only matches the given rev.
 * Every call waits a random moment so several devices interleave like they would over a network.
 */
function fakeCloud(seed: number, failRate = 0) {
  const rng = makeRng(seed);
  const rows = new Map<string, { data: unknown; rev: number }>();
  let writes = 0;
  const tick = () => new Promise((r) => setTimeout(r, rng.int(0, 3)));
  const maybeFail = () => (rng.chance(failRate) ? { message: 'network down', code: 'NET' } : null);

  const client = {
    from() {
      return {
        select() {
          const filters: Record<string, unknown> = {};
          const q = {
            eq(k: string, v: unknown) { filters[k] = v; return q; },
            async maybeSingle() {
              await tick();
              const err = maybeFail();
              if (err) return { data: null, error: err };
              const row = rows.get(filters.user_id as string);
              return { data: row ? JSON.parse(JSON.stringify(row)) : null, error: null };
            },
          };
          return q;
        },
        async insert(v: { user_id: string; data: unknown; rev: number }) {
          await tick();
          const err = maybeFail();
          if (err) return { error: err };
          if (rows.has(v.user_id)) return { error: { code: '23505', message: 'duplicate' } };
          rows.set(v.user_id, { data: jsonbRoundTrip(JSON.parse(JSON.stringify(v.data)), rng), rev: v.rev });
          writes++;
          return { error: null };
        },
        update(v: { data: unknown; rev: number }) {
          const filters: Record<string, unknown> = {};
          const q = {
            eq(k: string, val: unknown) { filters[k] = val; return q; },
            async select() {
              await tick();
              const err = maybeFail();
              if (err) return { data: null, error: err };
              const row = rows.get(filters.user_id as string);
              if (!row || row.rev !== filters.rev) return { data: [], error: null };
              rows.set(filters.user_id as string, { data: jsonbRoundTrip(JSON.parse(JSON.stringify(v.data)), rng), rev: v.rev });
              writes++;
              return { data: [{ rev: v.rev }], error: null };
            },
          };
          return q;
        },
      };
    },
  };
  return { client: client as unknown as SupabaseClient, rows, writes: () => writes };
}

const TODAY = new Date(2027, 2, 15);
const same = (a: AppData, b: AppData) => expect(canonical(a)).toBe(canonical(b));

describe('merging two devices', () => {
  it('is order-independent, repeatable and keeps everything (500 random pairs)', () => {
    const rng = makeRng(SEED + 10);
    for (let i = 0; i < 500; i++) {
      const base = randomData(rng, TODAY, rng.int(0, 6), rng.int(0, 30));
      let a = base;
      let b = JSON.parse(JSON.stringify(base)) as AppData;
      for (let k = rng.int(0, 15); k > 0; k--) a = randomOp(rng, a, TODAY);
      for (let k = rng.int(0, 15); k > 0; k--) b = randomOp(rng, b, TODAY);
      const c = randomData(rng, TODAY, rng.int(0, 3), rng.int(0, 5));

      same(merge(a, b), merge(b, a)); // phone-then-laptop = laptop-then-phone
      same(merge(merge(a, b), c), merge(a, merge(b, c)));
      same(merge(a, a), merge(merge(a, a), a));
      same(merge(merge(a, b), b), merge(a, b)); // syncing twice changes nothing

      const m = merge(a, b);
      // Nothing deleted comes back, unless it was edited (or restored from a backup) after the delete.
      for (const x of [...m.recurring, ...m.transactions, ...m.savings, ...m.goals]) {
        if (x.id in m.deleted) expect(x.updatedAt).toBeGreaterThan(m.deleted[x.id]);
      }
      // Anything added on one side and not deleted on the other survives.
      for (const x of [...a.transactions, ...b.transactions]) {
        if (!(x.id in m.deleted)) expect(m.transactions.some((y) => y.id === x.id)).toBe(true);
      }
      // The merged result is valid saved data.
      expect(sanitize(JSON.parse(JSON.stringify(m)))).not.toBeNull();
    }
  });

  it('a change made later wins over an earlier one', () => {
    let a = ops.addTransaction(emptyData(), { kind: 'expense', amount: 100, date: '2027-03-01', category: 'Groceries', note: 'milk' });
    const b = JSON.parse(JSON.stringify(a)) as AppData;
    const id = a.transactions[0].id;
    a = ops.updateTransaction(a, { ...a.transactions[0], amount: 120 });
    const b2 = ops.updateTransaction(b, { ...b.transactions[0], amount: 150 }); // later edit
    expect(merge(a, b2).transactions.find((x) => x.id === id)!.amount).toBe(150);
    expect(merge(b2, a).transactions.find((x) => x.id === id)!.amount).toBe(150);
  });

  it('a delete on one device removes it everywhere', () => {
    const a = ops.addTransaction(emptyData(), { kind: 'expense', amount: 100, date: '2027-03-01', category: 'Groceries', note: '' });
    const b = ops.deleteTransaction(JSON.parse(JSON.stringify(a)), a.transactions[0].id);
    expect(merge(a, b).transactions).toHaveLength(0);
    expect(merge(b, a).transactions).toHaveLength(0);
  });
});

describe('cloud sync', () => {
  it('first sign-in uploads, second device downloads and merges', async () => {
    const cloud = fakeCloud(SEED + 11);
    const rng = makeRng(SEED + 12);
    const laptop = randomData(rng, TODAY, 5, 40);
    const phone = randomData(rng, TODAY, 3, 10);
    const up = await syncOnce(cloud.client, 'u1', laptop);
    same(up, laptop);
    const down = await syncOnce(cloud.client, 'u1', phone);
    same(down, merge(laptop, phone));
    const laptopAgain = await syncOnce(cloud.client, 'u1', laptop);
    same(laptopAgain, down);
    const before = cloud.writes();
    await syncOnce(cloud.client, 'u1', laptopAgain); // nothing new: no write
    expect(cloud.writes()).toBe(before);
  });

  it('many devices editing and syncing at the same time end up identical, nothing lost', async () => {
    const rng = makeRng(SEED + 13);
    for (let round = 0; round < 25; round++) {
      const cloud = fakeCloud(SEED + 100 + round);
      const start = randomData(rng, TODAY, rng.int(0, 5), rng.int(0, 20));
      const devices: AppData[] = Array.from({ length: rng.int(2, 4) }, () => JSON.parse(JSON.stringify(start)));
      const everyAdded = new Set<string>();

      for (let step = 0; step < 12; step++) {
        // Each device makes a few changes offline…
        for (let i = 0; i < devices.length; i++) {
          for (let k = rng.int(0, 4); k > 0; k--) devices[i] = randomOp(rng, devices[i], TODAY);
          for (const x of devices[i].transactions) everyAdded.add(x.id);
        }
        // …then some of them sync at the same moment.
        const syncing = devices.map((_, i) => i).filter(() => rng.chance(0.7));
        const results = await Promise.allSettled(syncing.map((i) => syncOnce(cloud.client, 'u1', devices[i])));
        results.forEach((r, j) => {
          // A device keeps edits made while its sync was in flight: merge, never replace.
          if (r.status === 'fulfilled') devices[syncing[j]] = merge(devices[syncing[j]], r.value);
        });
      }
      // Everyone syncs until quiet.
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < devices.length; i++) devices[i] = merge(devices[i], await syncOnce(cloud.client, 'u1', devices[i]));
      }
      const cloudData = sanitize(cloud.rows.get('u1')!.data)!;
      for (const d of devices) same(d, cloudData);
      // Every transaction ever created is either still there or was deliberately deleted.
      for (const id of everyAdded) expect(cloudData.transactions.some((x) => x.id === id) || id in cloudData.deleted).toBe(true);
    }
  });

  it('survives a flaky network: errors are reported, nothing is corrupted, the next sync catches up', async () => {
    const rng = makeRng(SEED + 14);
    const cloud = fakeCloud(SEED + 15, 0.3);
    let phone = randomData(rng, TODAY, 3, 10);
    let laptop = randomData(rng, TODAY, 3, 10);
    let failures = 0;
    for (let i = 0; i < 60; i++) {
      phone = randomOp(rng, phone, TODAY);
      laptop = randomOp(rng, laptop, TODAY);
      for (const which of ['phone', 'laptop'] as const) {
        try {
          const r = await syncOnce(cloud.client, 'u1', which === 'phone' ? phone : laptop);
          if (which === 'phone') phone = merge(phone, r); else laptop = merge(laptop, r);
        } catch {
          failures++;
        }
      }
      const row = cloud.rows.get('u1');
      if (row) expect(sanitize(row.data)).not.toBeNull();
    }
    expect(failures).toBeGreaterThan(0);
    // Network comes back.
    const good = fakeCloud(SEED + 16);
    good.rows.set('u1', cloud.rows.get('u1') ?? { data: emptyData(), rev: 1 });
    for (let pass = 0; pass < 2; pass++) {
      phone = merge(phone, await syncOnce(good.client, 'u1', phone));
      laptop = merge(laptop, await syncOnce(good.client, 'u1', laptop));
    }
    same(phone, laptop);
  });
});
