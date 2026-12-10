import {
  Briefcase,
  Building2,
  Car,
  CircleDashed,
  Clapperboard,
  Coins,
  PiggyBank,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Store,
  Ticket,
  TrendingUp,
  Tv,
  Users,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Frequency, Kind } from './types';

export const SUBSCRIPTIONS = 'Subscriptions';

export const EXPENSE_CATEGORIES: Record<string, LucideIcon> = {
  [SUBSCRIPTIONS]: Tv,
  'Rent & Housing': House,
  Utilities: Zap,
  Groceries: ShoppingCart,
  'Food & Dining': Utensils,
  Transport: Car,
  Health: HeartPulse,
  Education: GraduationCap,
  Shopping: ShoppingBag,
  Entertainment: Ticket,
  Insurance: Shield,
  'Loans & EMI': Landmark,
  Family: Users,
  Other: CircleDashed,
};

export const INCOME_CATEGORIES: Record<string, LucideIcon> = {
  Salary: Briefcase,
  Freelance: Laptop,
  Business: Store,
  Investments: TrendingUp,
  Rental: Building2,
  'Royalties & Content': Clapperboard,
  'Interest & Dividends': PiggyBank,
  Gifts: Gift,
  Other: Coins,
};

export const categoriesFor = (kind: Kind) =>
  Object.keys(kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);

export function iconFor(kind: Kind, category: string): LucideIcon {
  const map = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  return map[category] ?? (kind === 'income' ? Coins : CircleDashed);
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
