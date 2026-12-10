import { useUI } from './uiContext';
import { todayISO } from '../lib/dates';
import type { Occurrence } from '../lib/schedule';
import { useStore } from '../lib/store';

/** Mark a due date as fully paid / received, or open the form to record part of it. */
export function useSettle() {
  const { addTransaction } = useStore();
  const ui = useUI();
  const base = (o: Occurrence) => ({
    kind: o.r.kind,
    category: o.r.category,
    note: o.r.person ? `${o.r.name} (${o.r.person})` : o.r.name,
    recurringId: o.r.id,
    forDate: o.iso,
    passive: o.r.passive,
  });
  return {
    full: (o: Occurrence) => addTransaction({ ...base(o), amount: o.remaining, date: todayISO() }),
    partial: (o: Occurrence) => ui.openTransaction(undefined, { ...base(o), amount: o.remaining }),
  };
}
