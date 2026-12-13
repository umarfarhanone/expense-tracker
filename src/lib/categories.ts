import type { Frequency, Kind } from './types';

export const SUBSCRIPTIONS = 'Subscriptions';

/** Two-letter tags shown in place of category pictures. */
export const EXPENSE_CATEGORIES: Record<string, string> = {
  [SUBSCRIPTIONS]: 'Sb',
  'Rent & Housing': 'Rn',
  Utilities: 'Ut',
  Groceries: 'Gr',
  'Food & Dining': 'Fd',
  Transport: 'Tr',
  Health: 'Hl',
  Education: 'Ed',
  Shopping: 'Sh',
  Entertainment: 'En',
  Insurance: 'In',
  'Loans & EMI': 'Ln',
  Family: 'Fm',
  Other: 'Ot',
};

export const INCOME_CATEGORIES: Record<string, string> = {
  Salary: 'Sa',
  Freelance: 'Fr',
  Business: 'Bz',
  Investments: 'Iv',
  Rental: 'Rt',
  'Royalties & Content': 'Ry',
  'Interest & Dividends': 'Dv',
  Gifts: 'Gf',
  Other: 'Ot',
};

export const categoriesFor = (kind: Kind) =>
  Object.keys(kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);

export function tagFor(kind: Kind, category: string): string {
  const map = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (map[category]) return map[category];
  const letters = category.replace(/[^\p{L}\p{N}]/gu, '');
  return letters ? letters[0].toUpperCase() + (letters[1] ?? '').toLowerCase() : '··';
}

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  monthly: 'Monthly',
  weekly: 'Weekly',
  yearly: 'Yearly',
  once: 'One-time',
};

export const FREQUENCY_SUFFIX: Record<Frequency, string> = {
  monthly: '/ month',
  weekly: '/ week',
  yearly: '/ year',
  once: 'once',
};
