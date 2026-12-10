import { useState, type FormEvent, type ReactNode } from 'react';
import Modal from './Modal';
import { Segmented } from './ui';
import { categoriesFor, FREQUENCY_LABEL } from '../lib/categories';
import { todayISO } from '../lib/dates';
import { fmt } from '../lib/money';
import { goalSaved, savingsTotal } from '../lib/ops';
import { isValidISO, MAX_AMOUNT } from '../lib/sanitize';
import { useStore } from '../lib/store';
import type { Frequency, Goal, Kind, Recurring, SavingsMove, Transaction } from '../lib/types';

/** Everyday default for a one-off transaction. */
const defaultCategory = (k: Kind) => (k === 'income' ? 'Salary' : 'Groceries');

function parseAmount(s: string): number {
  return Number(s.replace(/[^0-9.]/g, ''));
}

function amountError(n: number): string | null {
  if (!n || n <= 0) return 'Enter an amount greater than zero.';
  if (n > MAX_AMOUNT) return 'That amount is too large.';
  return null;
}

function Footer({ formId, submitLabel, onClose, onDelete, deleteConfirm }: { formId: string; submitLabel: string; onClose: () => void; onDelete?: () => void; deleteConfirm?: string }) {
  return (
    <>
      {onDelete && (
        <button
          type="button"
          className="btn btn-danger-ghost"
          onClick={() => {
            if (confirm(deleteConfirm ?? 'Delete this?')) {
              onDelete();
              onClose();
            }
          }}
        >
          Delete
        </button>
      )}
      <span className="spacer" />
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="submit" form={formId} className="btn btn-primary">{submitLabel}</button>
    </>
  );
}

function Check({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: ReactNode }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <strong>{label}</strong>
        {hint && <span className="muted small">{hint}</span>}
      </span>
    </label>
  );
}

const Err = ({ error }: { error: string }) => (error ? <p className="form-error" role="alert">{error}</p> : null);

/* ---------------- Transaction ---------------- */

export function TransactionModal({ initial, preset, onClose }: { initial?: Transaction; preset?: Partial<Transaction>; onClose: () => void }) {
  const { data, addTransaction, updateTransaction, deleteTransaction } = useStore();
  const start = { kind: 'expense' as Kind, amount: 0, date: todayISO(), category: '', note: '', passive: false, ...preset, ...initial };
  const [kind, setKind] = useState<Kind>(start.kind);
  const [amount, setAmount] = useState(start.amount ? String(start.amount) : '');
  const [date, setDate] = useState(start.date);
  const [category, setCategory] = useState(start.category || defaultCategory(start.kind));
  const [note, setNote] = useState(start.note);
  const [passive, setPassive] = useState(!!start.passive);
  const [error, setError] = useState('');

  const linked = start.recurringId ? data.recurring.find((r) => r.id === start.recurringId) : undefined;
  const isSettlement = !!linked && !initial;

  const changeKind = (k: Kind) => {
    setKind(k);
    if (!categoriesFor(k).includes(category)) setCategory(defaultCategory(k));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseAmount(amount);
    const bad = amountError(n);
    if (bad) return setError(bad);
    if (!isValidISO(date)) return setError('Pick a valid date.');
    const t = { kind, amount: n, date, category, note: note.trim(), passive: kind === 'income' && passive ? true : undefined };
    if (initial) updateTransaction({ ...initial, ...t });
    else addTransaction({ ...t, recurringId: preset?.recurringId, forDate: preset?.forDate });
    onClose();
  };

  const title = initial ? 'Edit transaction' : isSettlement ? (kind === 'income' ? 'Record money received' : 'Record a payment') : 'Add transaction';
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={<Footer formId="tx-form" submitLabel={initial ? 'Save changes' : isSettlement ? 'Save' : 'Add transaction'} onClose={onClose} onDelete={initial ? () => deleteTransaction(initial.id) : undefined} deleteConfirm="Delete this transaction? Your balance will change by this amount." />}
    >
      <form id="tx-form" className="form" onSubmit={submit}>
        {isSettlement ? (
          <p className="hint">
            For <strong>{linked.name}</strong>{linked.person ? ` (${linked.person})` : ''}. Enter less than the full amount for a partial payment; the rest stays pending.
          </p>
        ) : (
          <Segmented label="Type" value={kind} onChange={changeKind} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
        )}
        <div className="field">
          <label htmlFor="tx-amount">Amount (Rs)</label>
          <input id="tx-amount" className="input-lg" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="tx-category">Category</label>
            <select id="tx-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categoriesFor(kind).map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tx-date">Date</label>
            <input id="tx-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="tx-note">Note</label>
          <input id="tx-note" placeholder={kind === 'expense' ? 'e.g. Groceries at the supermarket' : 'e.g. Bonus'} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {kind === 'income' && <Check checked={passive} onChange={setPassive} label="Passive income" hint="Money that comes without active work: rent, dividends, royalties, interest." />}
        <Err error={error} />
      </form>
    </Modal>
  );
}

/* ---------------- Repeating income / bill / subscription ---------------- */

const REPEATS: Frequency[] = ['monthly', 'weekly', 'yearly'];

export function RecurringModal({ kind, initial, presetCategory, onClose }: { kind: Kind; initial?: Recurring; presetCategory?: string; onClose: () => void }) {
  const { addRecurring, updateRecurring, deleteRecurring } = useStore();
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [frequency, setFrequency] = useState<Frequency>(initial?.frequency ?? 'monthly');
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayISO());
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [category, setCategory] = useState(initial?.category ?? presetCategory ?? categoriesFor(kind)[0]);
  const [note, setNote] = useState(initial?.note ?? '');
  const [passive, setPassive] = useState(!!initial?.passive);
  const [error, setError] = useState('');

  const noun = kind === 'income' ? 'income source' : 'bill or subscription';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseAmount(amount);
    if (!name.trim()) return setError('Give it a name.');
    const bad = amountError(n);
    if (bad) return setError(bad);
    if (!isValidISO(startDate)) return setError('Pick a valid first date.');
    if (endDate && !isValidISO(endDate)) return setError('Pick a valid end date, or leave it empty.');
    if (endDate && endDate < startDate) return setError('End date must be after the first date.');
    const r = {
      kind,
      name: name.trim(),
      amount: n,
      frequency,
      startDate,
      endDate: endDate || undefined,
      category,
      note: note.trim() || undefined,
      active: initial?.active ?? true,
      passive: kind === 'income' && passive ? true : undefined,
    };
    if (initial) updateRecurring({ ...initial, ...r });
    else addRecurring(r);
    onClose();
  };

  return (
    <Modal
      title={initial ? `Edit ${noun}` : `Add ${noun}`}
      onClose={onClose}
      footer={<Footer formId="rec-form" submitLabel={initial ? 'Save changes' : 'Add'} onClose={onClose} onDelete={initial ? () => deleteRecurring(initial.id) : undefined} deleteConfirm={initial ? `Delete "${initial.name}"? Past transactions stay in your history.` : undefined} />}
    >
      <form id="rec-form" className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="rec-name">Name</label>
          <input id="rec-name" placeholder={kind === 'income' ? 'e.g. Salary, Shop rent, YouTube' : 'e.g. YouTube Premium, House rent'} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="rec-amount">Amount (Rs)</label>
            <input id="rec-amount" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="rec-freq">How often</label>
            <select id="rec-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              {REPEATS.map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}
            </select>
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="rec-cat">Category</label>
            <select id="rec-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categoriesFor(kind).map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-start">{kind === 'income' ? 'First pay date' : 'First due date'}</label>
            <input id="rec-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="rec-end">Ends on <span className="muted">(optional)</span></label>
          <input id="rec-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rec-note">Note <span className="muted">(optional)</span></label>
          <input id="rec-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {kind === 'income' && <Check checked={passive} onChange={setPassive} label="Passive income" hint="Rent, dividends, royalties, interest: money that comes without active work." />}
        <p className="hint">
          {frequency === 'monthly' && 'Repeats every month on the same day as the first date.'}
          {frequency === 'weekly' && 'Repeats every week on the same weekday as the first date.'}
          {frequency === 'yearly' && 'Repeats every year on the same date.'}
        </p>
        <Err error={error} />
      </form>
    </Modal>
  );
}

/* ---------------- One-time payment (owed to me / owed by me) ---------------- */

export function DueModal({ kind: startKind, initial, onClose }: { kind: Kind; initial?: Recurring; onClose: () => void }) {
  const { addRecurring, updateRecurring, deleteRecurring } = useStore();
  const [kind, setKind] = useState<Kind>(initial?.kind ?? startKind);
  const [person, setPerson] = useState(initial?.person ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [date, setDate] = useState(initial?.startDate ?? todayISO());
  const [category, setCategory] = useState(initial?.category ?? (startKind === 'income' ? 'Freelance' : 'Other'));
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState('');

  const changeKind = (k: Kind) => {
    setKind(k);
    if (!categoriesFor(k).includes(category)) setCategory(k === 'income' ? 'Freelance' : 'Other');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseAmount(amount);
    if (!name.trim()) return setError('What is it for?');
    const bad = amountError(n);
    if (bad) return setError(bad);
    if (!isValidISO(date)) return setError('Pick a valid due date.');
    const r = { kind, name: name.trim(), person: person.trim() || undefined, amount: n, frequency: 'once' as const, startDate: date, category, note: note.trim() || undefined, active: true };
    if (initial) updateRecurring({ ...initial, ...r, endDate: undefined });
    else addRecurring(r);
    onClose();
  };

  return (
    <Modal
      title={initial ? 'Edit payment' : kind === 'income' ? 'Money someone owes you' : 'Money you have to pay'}
      onClose={onClose}
      footer={<Footer formId="due-form" submitLabel={initial ? 'Save changes' : 'Add'} onClose={onClose} onDelete={initial ? () => deleteRecurring(initial.id) : undefined} deleteConfirm={initial ? `Delete "${initial.name}"? Payments already recorded stay in your history.` : undefined} />}
    >
      <form id="due-form" className="form" onSubmit={submit}>
        <Segmented label="Direction" value={kind} onChange={changeKind} options={[{ value: 'income', label: 'I will receive' }, { value: 'expense', label: 'I have to pay' }]} />
        <div className="field-row">
          <div className="field">
            <label htmlFor="due-person">{kind === 'income' ? 'From (client / person)' : 'To (person / company)'}</label>
            <input id="due-person" placeholder={kind === 'income' ? 'e.g. Ali Traders' : 'e.g. Tech Hub'} value={person} onChange={(e) => setPerson(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="due-name">For</label>
            <input id="due-name" placeholder={kind === 'income' ? 'e.g. Website project' : 'e.g. Laptop repair'} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="due-amount">Amount (Rs)</label>
            <input id="due-amount" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="due-date">Due date</label>
            <input id="due-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="due-cat">Category</label>
          <select id="due-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categoriesFor(kind).map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="due-note">Note <span className="muted">(optional)</span></label>
          <input id="due-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <p className="hint">You&rsquo;ll get a reminder before the due date. Record part-payments as they come in; the rest stays pending.</p>
        <Err error={error} />
      </form>
    </Modal>
  );
}

/* ---------------- Savings move ---------------- */

export function SavingsModal({ direction, goalId, initial, onClose }: { direction: 'in' | 'out'; goalId?: string; initial?: SavingsMove; onClose: () => void }) {
  const { data, balance, addSavingsMove, updateSavingsMove, deleteSavingsMove } = useStore();
  const [dir, setDir] = useState<'in' | 'out'>(initial ? (initial.amount >= 0 ? 'in' : 'out') : direction);
  const [amount, setAmount] = useState(initial ? String(Math.abs(initial.amount)) : '');
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [goal, setGoal] = useState(initial?.goalId ?? goalId ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState('');

  const available = goal ? goalSaved(data, goal) : savingsTotal(data);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseAmount(amount);
    const bad = amountError(n);
    if (bad) return setError(bad);
    if (!isValidISO(date)) return setError('Pick a valid date.');
    // When editing, the entry being edited doesn't count towards what's available.
    const usable = available - (initial && (goal ? initial.goalId === goal : true) ? initial.amount : 0);
    if (dir === 'out' && n > usable) return setError(`You only have ${fmt(usable)} saved${goal ? ' in this goal' : ''}.`);
    const s = { date, amount: dir === 'in' ? n : -n, goalId: goal || undefined, note: note.trim() };
    if (initial) updateSavingsMove({ ...initial, ...s });
    else addSavingsMove(s);
    onClose();
  };

  return (
    <Modal
      title={initial ? 'Edit savings entry' : dir === 'in' ? 'Move money to savings' : 'Take money out of savings'}
      onClose={onClose}
      footer={<Footer formId="sav-form" submitLabel={initial ? 'Save changes' : dir === 'in' ? 'Move to savings' : 'Withdraw'} onClose={onClose} onDelete={initial ? () => deleteSavingsMove(initial.id) : undefined} deleteConfirm="Delete this savings entry? Your balance and savings will change by this amount." />}
    >
      <form id="sav-form" className="form" onSubmit={submit}>
        <Segmented label="Direction" value={dir} onChange={setDir} options={[{ value: 'in', label: 'Add to savings' }, { value: 'out', label: 'Withdraw' }]} />
        <div className="field">
          <label htmlFor="sav-amount">Amount (Rs)</label>
          <input id="sav-amount" className="input-lg" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="sav-goal">Goal</label>
            <select id="sav-goal" value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="">General savings</option>
              {data.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sav-date">Date</label>
            <input id="sav-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="sav-note">Note <span className="muted">(optional)</span></label>
          <input id="sav-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <p className="hint">
          {dir === 'in' ? <>Moves money out of your spending balance ({fmt(balance)}) into savings.</> : <>Moves money back into your spending balance. Saved{goal ? ' in this goal' : ''}: {fmt(available)}.</>}
        </p>
        <Err error={error} />
      </form>
    </Modal>
  );
}

/* ---------------- Savings goal ---------------- */

export function GoalModal({ initial, onClose }: { initial?: Goal; onClose: () => void }) {
  const { addGoal, updateGoal, deleteGoal } = useStore();
  const [name, setName] = useState(initial?.name ?? '');
  const [target, setTarget] = useState(initial ? String(initial.target) : '');
  const [deadline, setDeadline] = useState(initial?.deadline ?? '');
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseAmount(target);
    if (!name.trim()) return setError('Give your goal a name.');
    const bad = amountError(n);
    if (bad) return setError(bad);
    if (deadline && !isValidISO(deadline)) return setError('Pick a valid date, or leave it empty.');
    const g = { name: name.trim(), target: n, deadline: deadline || undefined };
    if (initial) updateGoal({ ...initial, ...g });
    else addGoal(g);
    onClose();
  };

  return (
    <Modal
      title={initial ? 'Edit goal' : 'New savings goal'}
      onClose={onClose}
      footer={<Footer formId="goal-form" submitLabel={initial ? 'Save changes' : 'Create goal'} onClose={onClose} onDelete={initial ? () => deleteGoal(initial.id) : undefined} deleteConfirm="Delete this goal? Money saved for it stays in your general savings." />}
    >
      <form id="goal-form" className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="goal-name">Goal</label>
          <input id="goal-name" placeholder="e.g. Emergency fund, New bike, Umrah" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="goal-target">Target (Rs)</label>
            <input id="goal-target" inputMode="decimal" placeholder="0" value={target} onChange={(e) => setTarget(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="goal-deadline">By <span className="muted">(optional)</span></label>
            <input id="goal-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>
        <Err error={error} />
      </form>
    </Modal>
  );
}

/* ---------------- Balance ---------------- */

export function BalanceModal({ onClose }: { onClose: () => void }) {
  const { balance, setBalance } = useStore();
  const [value, setValue] = useState(String(Math.round(balance)));
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const neg = value.trim().startsWith('-');
    const n = parseAmount(value);
    if (value.trim() === '' || Number.isNaN(n)) return setError('Enter your current balance.');
    if (n > MAX_AMOUNT) return setError('That amount is too large.');
    setBalance(neg ? -n : n);
    onClose();
  };

  return (
    <Modal title="Update current balance" onClose={onClose} footer={<Footer formId="bal-form" submitLabel="Save balance" onClose={onClose} />}>
      <form id="bal-form" className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="bal">Amount in your account right now (Rs)</label>
          <input id="bal" className="input-lg" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <p className="hint">
          Currently tracked: <strong>{fmt(balance)}</strong>. Set this to match your bank app (not counting savings you keep separately). From here on,
          every transaction you add moves the balance automatically.
        </p>
        <Err error={error} />
      </form>
    </Modal>
  );
}
