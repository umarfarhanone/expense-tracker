import { addMonths, startOfMonth, toISO, todayDate } from './dates';
import * as ops from './ops';
import { occurrences } from './schedule';
import { emptyData } from './store';
import type { AppData, Recurring } from './types';

/** Deterministic pseudo-random numbers so the sample looks the same every time. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Realistic demo data: six months of history plus a plan, so every screen has something to show. */
export function sampleData(): AppData {
  const today = todayDate();
  const first = addMonths(today, -5);
  const anchor = (day: number, monthOffset = -5) => {
    const m = addMonths(today, monthOffset);
    return toISO(new Date(m.getFullYear(), m.getMonth(), day));
  };
  const rel = (days: number) => toISO(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days));

  type Plan = Omit<Recurring, 'id' | 'updatedAt'>;
  const plan: Plan[] = [
    { kind: 'income', name: 'Salary', amount: 185000, frequency: 'monthly', startDate: anchor(1), category: 'Salary', active: true },
    { kind: 'income', name: 'Freelance retainer', amount: 40000, frequency: 'monthly', startDate: anchor(20), category: 'Freelance', active: true },
    { kind: 'income', name: 'Shop rent', amount: 25000, frequency: 'monthly', startDate: anchor(10), category: 'Rental', active: true, passive: true },
    { kind: 'income', name: 'YouTube channel', amount: 8000, frequency: 'monthly', startDate: anchor(21), category: 'Royalties & Content', active: true, passive: true },
    { kind: 'expense', name: 'House rent', amount: 55000, frequency: 'monthly', startDate: anchor(5), category: 'Rent & Housing', active: true },
    { kind: 'expense', name: 'Electricity bill', amount: 9500, frequency: 'monthly', startDate: anchor(12), category: 'Utilities', active: true },
    { kind: 'expense', name: 'Gas bill', amount: 2800, frequency: 'monthly', startDate: anchor(14), category: 'Utilities', active: true },
    { kind: 'expense', name: 'Home internet', amount: 4200, frequency: 'monthly', startDate: anchor(7), category: 'Utilities', active: true },
    { kind: 'expense', name: 'Mobile package', amount: 1500, frequency: 'monthly', startDate: anchor(3), category: 'Utilities', active: true },
    { kind: 'expense', name: 'Netflix', amount: 1100, frequency: 'monthly', startDate: anchor(18), category: 'Subscriptions', active: true },
    { kind: 'expense', name: 'Spotify', amount: 479, frequency: 'monthly', startDate: anchor(22), category: 'Subscriptions', active: true },
    { kind: 'expense', name: 'YouTube Premium', amount: 699, frequency: 'monthly', startDate: anchor(25), category: 'Subscriptions', active: true },
    { kind: 'expense', name: 'Cloud storage', amount: 870, frequency: 'monthly', startDate: anchor(15), category: 'Subscriptions', active: true },
    { kind: 'expense', name: 'Gym membership', amount: 6000, frequency: 'monthly', startDate: anchor(2), category: 'Health', active: true },
    { kind: 'expense', name: 'Car insurance', amount: 48000, frequency: 'yearly', startDate: anchor(15, 3), category: 'Insurance', active: true },
  ];

  let d = emptyData();
  for (const p of plan) d = ops.addRecurring(d, p);
  const rand = rng(42);

  // Past due dates were paid on time, except the internet bill this month (left overdue on purpose).
  for (const r of d.recurring) {
    for (const day of occurrences(r, first, today)) {
      const iso = toISO(day);
      if (r.name === 'Home internet' && day.getMonth() === today.getMonth() && day.getFullYear() === today.getFullYear()) continue;
      d = ops.addTransaction(d, { kind: r.kind, amount: r.amount, date: iso, category: r.category, note: r.name, recurringId: r.id, forDate: iso, passive: r.passive });
    }
  }

  // Day-to-day spending.
  const variable: [string, string[], number, number, number][] = [
    ['Groceries', ['Weekly groceries', 'Fruit & vegetables', 'Supermarket'], 2500, 8500, 5],
    ['Food & Dining', ['Dinner out', 'Lunch', 'Coffee', 'Food delivery'], 900, 4500, 6],
    ['Transport', ['Fuel', 'Ride share', 'Car service'], 1500, 7000, 4],
    ['Shopping', ['Clothes', 'Electronics', 'Home items'], 2500, 16000, 1.5],
    ['Entertainment', ['Cinema', 'Concert tickets', 'Games'], 1200, 5000, 1],
    ['Health', ['Pharmacy', 'Doctor visit'], 1000, 6000, 0.7],
    ['Family', ['Family support', 'Gifts for family'], 5000, 15000, 0.6],
  ];
  for (let c = startOfMonth(first); c.getTime() <= today.getTime(); c = addMonths(c, 1)) {
    const lastDay = c.getMonth() === today.getMonth() && c.getFullYear() === today.getFullYear() ? today.getDate() : new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate();
    const scale = lastDay / 30;
    for (const [category, notes, min, max, perMonth] of variable) {
      const count = Math.round(perMonth * scale + (rand() - 0.5));
      for (let i = 0; i < count; i++) {
        const day = 1 + Math.floor(rand() * lastDay);
        const amount = Math.round((min + rand() * (max - min)) / 50) * 50;
        d = ops.addTransaction(d, { kind: 'expense', amount, date: toISO(new Date(c.getFullYear(), c.getMonth(), day)), category, note: notes[Math.floor(rand() * notes.length)] });
      }
    }
    // Monthly transfer to savings.
    d = ops.addSavingsMove(d, { date: toISO(new Date(c.getFullYear(), c.getMonth(), 2)), amount: 30000, note: 'Monthly savings' });
  }
  d = ops.addTransaction(d, { kind: 'income', amount: 15000, date: anchor(10, -2), category: 'Gifts', note: 'Eid gift' });

  // One-time money owed both ways.
  const once = (p: Omit<Plan, 'frequency' | 'active'>) => (d = ops.addRecurring(d, { ...p, frequency: 'once', active: true }));
  once({ kind: 'income', name: 'Website redesign', person: 'Ali Traders', amount: 120000, startDate: rel(6), category: 'Freelance' });
  once({ kind: 'income', name: 'Logo design', person: 'Sara (client)', amount: 25000, startDate: rel(-4), category: 'Freelance' });
  once({ kind: 'income', name: 'Loan returned', person: 'Hamza', amount: 20000, startDate: rel(15), category: 'Other' });
  once({ kind: 'expense', name: 'Laptop repair', person: 'Tech Hub', amount: 18000, startDate: rel(2), category: 'Shopping' });
  once({ kind: 'expense', name: 'Wedding gift', person: 'Cousin', amount: 15000, startDate: rel(20), category: 'Family' });

  // Partial payment received on the website job.
  const job = d.recurring.find((r) => r.name === 'Website redesign')!;
  d = ops.addTransaction(d, { kind: 'income', amount: 40000, date: rel(-10), category: 'Freelance', note: 'Website redesign (advance)', recurringId: job.id, forDate: job.startDate });

  // Savings goals.
  d = ops.addGoal(d, { name: 'Emergency fund', target: 300000, deadline: toISO(addMonths(today, 10)) });
  d = ops.addGoal(d, { name: 'New phone', target: 120000, deadline: toISO(addMonths(today, 4)) });
  const [g1, g2] = d.goals;
  d = ops.addSavingsMove(d, { date: rel(-30), amount: 60000, goalId: g1.id, note: 'Moved to emergency fund' });
  d = ops.addSavingsMove(d, { date: rel(-8), amount: 35000, goalId: g2.id, note: 'Phone fund' });

  return ops.setBalance(d, 412350);
}
