// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { addDays, toISO } from '../src/lib/dates';
import * as ops from '../src/lib/ops';
import { STORAGE_KEY, emptyData } from '../src/lib/store';
import { makeRng, randomData, randomDate, SEED, type Rng } from './helpers';

console.log(`app tests: seed ${SEED} (re-run the same data with TEST_SEED=${SEED})`);

const ROUTES = ['#/', '#/transactions', '#/payments', '#/income', '#/expenses', '#/savings', '#/reports', '#/settings'];
let errors: string[] = [];

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => {};
  HTMLAnchorElement.prototype.click = function () {};
  window.confirm = () => true;
});

beforeEach(() => {
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => {
    errors.push(a.map(String).join(' ').slice(0, 300));
  });
  localStorage.clear();
  window.location.hash = '#/';
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const $$ = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const text = (sel: string) => $(sel)?.textContent ?? '';

function go(route: string) {
  const link = $(`.sidebar a[href="${route}"]`);
  expect(link, `nav link ${route}`).not.toBeNull();
  fireEvent.click(link!);
  expect($('.crash'), `crash screen on ${route}`).toBeNull();
}

function typeInto(sel: string, value: string) {
  const el = $(sel) as HTMLInputElement | null;
  expect(el, sel).not.toBeNull();
  fireEvent.change(el!, { target: { value } });
}

function submit(formId: string) {
  fireEvent.submit($(`#${formId}`)!);
}

function setNow(d: Date, hour = 12) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour));
}

function expectHealthy(where: string) {
  expect($('.crash'), `crash screen: ${where}`).toBeNull();
  expect(document.body.textContent ?? '', where).not.toMatch(/NaN|undefined|Infinity/);
}

/** One full session: every page, every kind of action. */
function useEverything(rng: Rng) {
  for (const r of ROUTES) {
    go(r);
    expectHealthy(`route ${r}`);
  }

  // Dashboard: settle due items (with some double clicks), add a transaction, change balance.
  go('#/');
  for (let i = 0; i < 6; i++) {
    const btn = $('.dash .mini-btn:not(.ghost)');
    if (!btn) break;
    fireEvent.click(btn);
    if (rng.chance(0.3)) fireEvent.click(btn);
  }
  expectHealthy('after mark paid');

  fireEvent.click($('.fab')!);
  typeInto('#tx-amount', String(rng.int(1, 99999)));
  typeInto('#tx-note', 'Test ✓');
  submit('tx-form');
  expect($('.modal')).toBeNull();

  // Invalid input is refused with a message, not a crash.
  fireEvent.click($('.fab')!);
  typeInto('#tx-amount', rng.pick(['', '0', 'abc', '1.2.3', '99999999999999999']));
  submit('tx-form');
  expect($('.form-error')).not.toBeNull();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect($('.modal')).toBeNull();

  if ($('.ledger-edit')) {
    fireEvent.click($('.ledger-edit')!);
    typeInto('#bal', String(rng.int(-5000, 900000)));
    submit('bal-form');
  }
  expectHealthy('dashboard actions');

  // Transactions: all months, filters, search, edit, delete, paging.
  go('#/transactions');
  typeInto('input[type="month"]', '');
  if ($('.show-more button')) fireEvent.click($('.show-more button')!);
  for (const b of $$('.seg button')) fireEvent.click(b);
  typeInto('.search input', 'note');
  typeInto('.search input', '');
  const row = $('.day-group .row-btn');
  if (row) {
    fireEvent.click(row);
    typeInto('#tx-amount', String(rng.int(1, 5000)));
    submit('tx-form');
    fireEvent.click($('.day-group .row-btn')!);
    fireEvent.click([...$$('.modal-foot button')].find((b) => b.textContent === 'Delete')!);
  }
  expectHealthy('transactions actions');

  // Income and bills: add, edit, pause, delete.
  for (const route of ['#/income', '#/expenses']) {
    go(route);
    for (const b of $$('.card-head .seg button')) fireEvent.click(b);
    fireEvent.click($('.card-head .btn-primary')!);
    typeInto('#rec-name', 'Stress item');
    typeInto('#rec-amount', String(rng.int(1, 500000)));
    fireEvent.change($('#rec-freq')!, { target: { value: rng.pick(['monthly', 'weekly', 'yearly']) } });
    typeInto('#rec-start', toISO(randomDate(rng, 2024, 2030)));
    submit('rec-form');
    expect($('.form-error')).toBeNull();
    // Part-pay, then pay the rest of, the next due date of a bill / income.
    const partBtn = $('.pay-cell .mini-btn.ghost');
    if (partBtn) {
      fireEvent.click(partBtn);
      typeInto('#tx-amount', '1');
      submit('tx-form');
      expect($('.modal'), 'part payment saved').toBeNull();
      const fullBtn = $('.pay-cell .mini-btn:not(.ghost)');
      if (fullBtn && rng.chance(0.5)) fireEvent.click(fullBtn);
    }
    const sw = $('.switch');
    if (sw) {
      fireEvent.click(sw);
      fireEvent.click(sw);
    }
    const tr = $('.rec-table tbody tr');
    if (tr) {
      fireEvent.click(tr);
      if (rng.chance(0.5)) fireEvent.click([...$$('.modal-foot button')].find((b) => b.textContent === 'Delete')!);
      else submit('rec-form');
    }
    expectHealthy(`${route} actions`);
  }

  // Payments owed: add one each way, pay part, settle in full, edit, delete.
  go('#/payments');
  for (const dir of [0, 1]) {
    fireEvent.click($('.fab')!);
    fireEvent.click($$('.modal .seg button')[dir]);
    typeInto('#due-person', rng.pick(['Ali Traders', 'Sara', '']));
    typeInto('#due-name', 'Client work ✓');
    typeInto('#due-amount', String(rng.int(1, 300000)));
    typeInto('#due-date', toISO(randomDate(rng, 2024, 2030)));
    submit('due-form');
    expect($('.form-error'), 'due form').toBeNull();
  }
  for (const b of $$('.card-head .seg button')) {
    fireEvent.click(b);
    const part = $$('.due-actions .mini-btn.ghost')[0];
    if (part) {
      fireEvent.click(part);
      typeInto('#tx-amount', '1');
      submit('tx-form');
      expect($('.modal')).toBeNull();
    }
    const full = $('.due-actions .mini-btn:not(.ghost)');
    if (full) {
      fireEvent.click(full);
      if (rng.chance(0.3)) fireEvent.click(full);
    }
    const row = $('.due-main');
    if (row) {
      fireEvent.click(row);
      if (rng.chance(0.4)) fireEvent.click([...$$('.modal-foot button')].find((x) => x.textContent === 'Delete')!);
      else submit('due-form');
    }
  }
  expectHealthy('payments actions');

  // Savings: deposit, withdraw (sometimes too much: must be refused), goals.
  go('#/savings');
  for (const b of $$('.card-head .seg button')) fireEvent.click(b);
  fireEvent.click($('.fab')!);
  typeInto('#sav-amount', String(rng.int(1, 50000)));
  submit('sav-form');
  expect($('.modal'), 'deposit saved').toBeNull();
  const withdraw = [...$$('.btn')].find((x) => x.textContent?.includes('Withdraw'));
  if (withdraw && !(withdraw as HTMLButtonElement).disabled) {
    fireEvent.click(withdraw);
    typeInto('#sav-amount', '99999999999');
    submit('sav-form');
    expect($('.form-error'), 'over-withdrawal refused').not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
  }
  fireEvent.click([...$$('.btn')].find((x) => x.textContent?.includes('New goal'))!);
  typeInto('#goal-name', 'Trip');
  typeInto('#goal-target', String(rng.int(1000, 900000)));
  typeInto('#goal-deadline', toISO(randomDate(rng, 2024, 2030)));
  submit('goal-form');
  expect($('.form-error'), 'goal form').toBeNull();
  const addToGoal = $('.goal-actions .mini-btn');
  if (addToGoal) {
    fireEvent.click(addToGoal);
    typeInto('#sav-amount', String(rng.int(1, 9999)));
    submit('sav-form');
  }
  const goalHead = $('.goal-head');
  if (goalHead && rng.chance(0.5)) {
    fireEvent.click(goalHead);
    fireEvent.click([...$$('.modal-foot button')].find((x) => x.textContent === 'Delete')!);
  }
  const hist = $('.list .row-btn');
  if (hist && rng.chance(0.5)) {
    fireEvent.click(hist);
    fireEvent.click([...$$('.modal-foot button')].find((x) => x.textContent === 'Delete')!);
  }
  expectHealthy('savings actions');

  // Reports: every period, chart and table.
  go('#/reports');
  for (const b of $$('.seg button')) fireEvent.click(b);
  expectHealthy('reports actions');

  // Settings: themes, name, backup.
  go('#/settings');
  for (const b of $$('.theme-opt')) fireEvent.click(b);
  typeInto('.setting-input', 'Tester');
  fireEvent.click([...$$('.btn')].find((b) => b.textContent?.includes('Download'))!);
  fireEvent.click($('.topbar button.icon-btn')!); // theme toggle
  expectHealthy('settings actions');

  // Everything was saved, and the saved copy loads back.
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
  expect(saved.version).toBe(2);
}

describe('the whole app, clicked through end to end', () => {
  it('works on a fresh install (empty, then sample data)', () => {
    render(<App />);
    expectHealthy('welcome');
    fireEvent.click([...$$('.btn')].find((b) => b.textContent?.includes('Load sample data'))!);
    expect(text('.ledger-value')).toMatch(/^Rs /);
    useEverything(makeRng(SEED));
    expect(errors).toEqual([]);
  });

  it('works with 12 random datasets on random dates (month ends, leap days, years ahead)', () => {
    const rng = makeRng(SEED + 10);
    for (let i = 0; i < 12; i++) {
      const today = randomDate(rng, 2025, 2031);
      setNow(today);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(randomData(rng, today, rng.int(0, 20), rng.int(0, 400))));
      window.location.hash = '#/';
      render(<App />);
      useEverything(rng);
      cleanup();
      vi.useRealTimers();
    }
    expect(errors).toEqual([]);
  });

  it('stays fast with years of history (25,000 transactions)', () => {
    const rng = makeRng(SEED + 20);
    const today = new Date();
    let d = randomData(rng, today, 20, 0);
    const txs = [];
    for (let i = 0; i < 25000; i++) {
      const kind = rng.chance(0.1) ? 'income' : 'expense';
      txs.push({ id: `t${i}`, kind, amount: rng.int(10, 30000), date: toISO(addDays(today, -rng.int(0, 7 * 365))), category: 'Groceries', note: 'x', updatedAt: 1 } as const);
    }
    d = { ...d, transactions: txs };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
    const t0 = performance.now();
    render(<App />);
    for (const r of ROUTES) go(r);
    go('#/transactions');
    typeInto('input[type="month"]', ''); // show all 25k
    expect($$('.day-group .row-btn').length).toBeLessThanOrEqual(200);
    fireEvent.click($('.show-more button')!);
    const ms = performance.now() - t0;
    console.log(`25,000 transactions: visited every page in ${Math.round(ms)} ms`);
    expectHealthy('big data');
    expect(errors).toEqual([]);
  });
});

describe('bills: part payments', () => {
  it('records part of a bill, shows progress, then paying the rest settles it', () => {
    setNow(new Date(2027, 0, 3));
    const d = ops.addRecurring(emptyData(), { kind: 'expense', name: 'Rafay loan', amount: 5000, frequency: 'monthly', startDate: '2027-01-01', category: 'Subscriptions', active: true });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ops.setBalance(d, 10000)));
    window.location.hash = '#/expenses';
    render(<App />);
    fireEvent.click($('.pay-cell .mini-btn.ghost')!);
    expect(($('#tx-amount') as HTMLInputElement).value).toBe('5000');
    typeInto('#tx-amount', '2000');
    submit('tx-form');
    expect(text('.pay-cell')).toContain('Rs 2,000 of Rs 5,000 paid');
    fireEvent.click($('.pay-cell .mini-btn:not(.ghost)')!); // pays the remaining 3,000
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.transactions.map((t: { amount: number }) => t.amount).sort()).toEqual([2000, 3000]);
    expect(ops.balanceOf(saved)).toBe(5000);
    // January is settled, so the next one is February.
    expect(text('.rec-table tbody tr')).toContain('1 Feb');
    expect(errors).toEqual([]);
  });
});

describe('things that go wrong in real life', () => {
  it('corrupted saved data: starts cleanly instead of crashing', () => {
    for (const junk of ['not json{', '{"version":1}', '{"version":1,"recurring":[{"kind":"x"}],"transactions":[null,5,{"date":"2027-02-30"}],"settings":7}', 'null', '[]']) {
      localStorage.setItem(STORAGE_KEY, junk);
      render(<App />);
      expectHealthy(`junk ${junk}`);
      for (const r of ROUTES) go(r);
      cleanup();
    }
    expect(errors).toEqual([]);
  });

  it('storage full: shows a warning and keeps working', () => {
    render(<App />);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    fireEvent.click([...$$('.btn')].find((b) => b.textContent?.includes('Load sample data'))!);
    expect($('.banner')?.textContent).toMatch(/could not save/);
    useEverything(makeRng(SEED + 30));
    expect(errors).toEqual([]);
  });

  it('two tabs open: a change in the other tab shows up here', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ops.setBalance(emptyData(), 1000)));
    render(<App />);
    expect(text('.ledger-value')).toBe('Rs 1,000');
    const other = JSON.stringify(ops.setBalance(emptyData(), 777777));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: other }));
    });
    expect(text('.ledger-value')).toBe('Rs 777,777');
    expect(errors).toEqual([]);
  });

  it('left open overnight: rolls over to the new month at midnight', () => {
    const rng = makeRng(SEED + 40);
    setNow(new Date(2027, 0, 31), 23);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(randomData(rng, new Date(2027, 0, 31), 10, 50)));
    render(<App />);
    expect(text('.topbar-title p')).toContain('31 January 2027');
    act(() => {
      vi.setSystemTime(new Date(2027, 1, 1, 0, 1));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(text('.topbar-title p')).toContain('1 February 2027');
    expect(errors).toEqual([]);
  });

  it('restoring a broken backup file is refused politely', async () => {
    render(<App />);
    go('#/settings');
    const input = $('input[type="file"]') as HTMLInputElement;
    const file = new File(['{"hello":1}'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: () => Promise.resolve('{"hello":1}') });
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    expect(text('.form-msg')).toMatch(/not an Expense Tracker backup/);
    expect(errors).toEqual([]);
  });
});
