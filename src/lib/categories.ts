import {
  Bag,
  Bolt,
  Briefcase,
  Building,
  Car,
  Cart,
  Coins,
  Dots,
  Gift,
  GradCap,
  Heart,
  House,
  Landmark,
  Laptop,
  Percent,
  Play,
  Shield,
  Store,
  Ticket,
  TrendUp,
  Tv,
  Users,
  Utensils,
  type Icon,
} from '../components/icons';
import type { Frequency, Kind } from './types';

export const SUBSCRIPTIONS = 'Subscriptions';

export const EXPENSE_CATEGORIES: Record<string, Icon> = {
  [SUBSCRIPTIONS]: Tv,
  'Rent & Housing': House,
  Utilities: Bolt,
  Groceries: Cart,
  'Food & Dining': Utensils,
  Transport: Car,
  Health: Heart,
  Education: GradCap,
  Shopping: Bag,
  Entertainment: Ticket,
  Insurance: Shield,
  'Loans & EMI': Landmark,
  Family: Users,
  Other: Dots,
};

export const INCOME_CATEGORIES: Record<string, Icon> = {
  Salary: Briefcase,
  Freelance: Laptop,
  Business: Store,
  Investments: TrendUp,
  Rental: Building,
  'Royalties & Content': Play,
  'Interest & Dividends': Percent,
  Gifts: Gift,
  Other: Coins,
};

export const categoriesFor = (kind: Kind) =>
  Object.keys(kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);

/** The picture for a category, or null for a category the user made up (shown as letters). */
export function iconFor(kind: Kind, category: string): Icon | null {
  const map = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (category === 'Everything else') return Dots;
  return map[category] ?? null;
}

/** Two letters for a custom category. */
export function tagFor(category: string): string {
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
