import { createContext, useContext } from 'react';
import type { Goal, Kind, Recurring, SavingsMove, Transaction } from '../lib/types';

export interface UI {
  openTransaction: (initial?: Transaction, preset?: Partial<Transaction>) => void;
  openRecurring: (kind: Kind, initial?: Recurring, presetCategory?: string) => void;
  /** One-time payment owed to you (income) or by you (expense). */
  openDue: (kind: Kind, initial?: Recurring) => void;
  openSavings: (direction: 'in' | 'out', goalId?: string, initial?: SavingsMove) => void;
  openGoal: (initial?: Goal) => void;
  openBalance: () => void;
}

export const UICtx = createContext<UI | null>(null);

export function useUI(): UI {
  const v = useContext(UICtx);
  if (!v) throw new Error('useUI must be used inside Layout');
  return v;
}
