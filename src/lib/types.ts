export type Kind = 'income' | 'expense';
export type Frequency = 'monthly' | 'weekly' | 'yearly' | 'once';
export type ThemePref = 'light' | 'dark' | 'system';

/** Every synced item carries the time it last changed, so devices can merge edits. */
interface Synced {
  id: string;
  /** ms since epoch of the last change (0 for data from before sync existed). */
  updatedAt: number;
}

/**
 * A planned money flow. Repeating ones are salary, rent, subscriptions, bills.
 * One-time ones (frequency 'once') are payments you owe someone or a client owes you.
 */
export interface Recurring extends Synced {
  kind: Kind;
  name: string;
  amount: number;
  frequency: Frequency;
  /** First due date (YYYY-MM-DD). Its day / weekday / month anchors the schedule. */
  startDate: string;
  /** Optional last date (YYYY-MM-DD) after which it stops. */
  endDate?: string;
  category: string;
  active: boolean;
  note?: string;
  /** Who pays you / who you pay (mainly for one-time payments). */
  person?: string;
  /** Income that arrives without active work: rent, dividends, royalties, interest... */
  passive?: boolean;
}

/** Money that actually moved in or out of the account. */
export interface Transaction extends Synced {
  kind: Kind;
  amount: number;
  /** Date the money moved (YYYY-MM-DD). */
  date: string;
  category: string;
  note: string;
  /** Set when this transaction settles (all or part of) a planned item. */
  recurringId?: string;
  /** The scheduled due date (YYYY-MM-DD) this transaction settles. */
  forDate?: string;
  passive?: boolean;
}

/** Money moved into savings (amount > 0) or taken back out (amount < 0). */
export interface SavingsMove extends Synced {
  date: string;
  amount: number;
  goalId?: string;
  note: string;
}

export interface Goal extends Synced {
  name: string;
  target: number;
  /** Optional target date (YYYY-MM-DD). */
  deadline?: string;
}

export interface Settings {
  theme: ThemePref;
  userName: string;
  /** Balance = balanceAdjustment + all income − all expenses − money moved to savings. */
  balanceAdjustment: number;
  /** Remind this many days before something is due. */
  remindDaysBefore: number;
  updatedAt: number;
}

export interface AppData {
  version: 2;
  recurring: Recurring[];
  transactions: Transaction[];
  savings: SavingsMove[];
  goals: Goal[];
  settings: Settings;
  /** Deleted item ids and when they were deleted, so a delete reaches every device. */
  deleted: Record<string, number>;
}
