import { useState } from 'react';
import { Check, Plus, Receipt, Wallet } from '../components/icons';
import { useSettle } from '../components/settle';
import { Card, CategoryIcon, Empty, Segmented, Stat, Switch } from '../components/ui';
import { useUI } from '../components/uiContext';
import { FREQUENCY_SUFFIX, SUBSCRIPTIONS } from '../lib/categories';
import { isOnce, useFinance } from '../lib/finance';
import { addDays, diffDays, endOfMonth, fmtDate, startOfMonth, toISO } from '../lib/dates';
import { fmt } from '../lib/money';
import { monthlyEquivalent, occurrences, paidKey, schedule, type Occurrence } from '../lib/schedule';
import { useStore } from '../lib/store';
import type { Kind, Recurring } from '../lib/types';

type Filter = 'all' | 'subs' | 'bills' | 'active' | 'passive';

export default function RecurringPage({ kind }: { kind: Kind }) {
  const { data, updateRecurring } = useStore();
  const ui = useUI();
  const f = useFinance();
  const settle = useSettle();
  const [filter, setFilter] = useState<Filter>('all');

  const isIncome = kind === 'income';
  const matches = (r: Recurring) => {
    switch (filter) {
      case 'subs': return r.category === SUBSCRIPTIONS;
      case 'bills': return r.category !== SUBSCRIPTIONS;
      case 'passive': return !!r.passive;
      case 'active': return !r.passive;
      default: return true;
    }
  };
  const items = data.recurring
    .filter((r) => r.kind === kind && !isOnce(r))
    .filter(matches)
    .sort((a, b) => Number(b.active) - Number(a.active) || monthlyEquivalent(b) - monthlyEquivalent(a));

  const active = data.recurring.filter((r) => r.kind === kind && r.active && !isOnce(r));
  const monthlyTotal = active.reduce((a, r) => a + monthlyEquivalent(r), 0);
  const thisMonth = f.thisMonth.filter((o) => o.r.kind === kind && !isOnce(o.r));
  const done = thisMonth.reduce((a, o) => a + o.paidAmount, 0);
  const pending = thisMonth.reduce((a, o) => a + o.remaining, 0);
  const subs = active.filter((r) => r.category === SUBSCRIPTIONS);
  const passiveMonthly = active.filter((r) => r.passive).reduce((a, r) => a + monthlyEquivalent(r), 0);

  /** The due date to pay next: the oldest unpaid one from this month on (can be paid ahead). */
  function current(r: Recurring): Occurrence | null {
    if (!r.active) return null;
    return schedule([r], f.paid, startOfMonth(f.today), addDays(f.today, 400)).find((o) => !o.paid) ?? null;
  }

  /** Status of this month's due date(s) for r. */
  function status(r: Recurring): { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral' } {
    if (!r.active) return { label: 'Paused', tone: 'neutral' };
    const occ = occurrences(r, startOfMonth(f.today), endOfMonth(f.today));
    if (occ.length === 0) return { label: 'Not this month', tone: 'neutral' };
    const unpaid = occ.filter((d) => (f.paid.get(paidKey(r.id, toISO(d))) ?? 0) < r.amount);
    if (unpaid.length === 0) return { label: isIncome ? 'Received' : 'Paid', tone: 'good' };
    if (diffDays(unpaid[0], f.today) < 0) return { label: isIncome ? 'Late' : 'Overdue', tone: 'bad' };
    return { label: isIncome ? 'Expected' : 'Due', tone: 'warn' };
  }

  return (
    <div className="page">
      <div className="stats stats-3">
        <Stat label={isIncome ? 'Expected per month' : 'Fixed costs per month'} value={fmt(monthlyTotal)} sub={<>{active.length} active {isIncome ? 'sources' : 'items'}</>} />
        <Stat label={isIncome ? 'Received this month' : 'Paid this month'} value={fmt(done)} tone={isIncome ? 'pos' : undefined} sub={<>{fmt(pending)} {isIncome ? 'still to come' : 'still to pay'}</>} />
        {isIncome ? (
          <Stat label="Passive income per month" value={fmt(passiveMonthly)} tone="pos" sub={<>{monthlyTotal ? Math.round((passiveMonthly / monthlyTotal) * 100) : 0}% of income · {fmt(passiveMonthly * 12)} a year</>} />
        ) : (
          <Stat label="Subscriptions" value={fmt(subs.reduce((a, r) => a + monthlyEquivalent(r), 0))} sub={<>{subs.length} active · {fmt(subs.reduce((a, r) => a + monthlyEquivalent(r), 0) * 12)} a year</>} />
        )}
      </div>

      <Card
        title={isIncome ? 'Income sources' : 'Bills & subscriptions'}
        aside={
          <div className="card-aside-row">
            {isIncome ? (
              <Segmented label="Filter" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'passive', label: 'Passive' }]} />
            ) : (
              <Segmented label="Filter" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'subs', label: 'Subscriptions' }, { value: 'bills', label: 'Bills' }]} />
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={() => ui.openRecurring(kind, undefined, filter === 'subs' ? SUBSCRIPTIONS : undefined)}>
              <Plus size={15} strokeWidth={2.4} /> Add
            </button>
          </div>
        }
      >
        {items.length === 0 ? (
          <Empty
            icon={isIncome ? <Wallet size={22} /> : <Receipt size={22} />}
            title={isIncome ? 'No income sources yet' : 'Nothing here yet'}
            text={isIncome ? 'Add your salary and any other money you receive regularly.' : 'Add rent, utility bills, loan payments and subscriptions like Netflix or Spotify.'}
            action={<button type="button" className="btn btn-primary" onClick={() => ui.openRecurring(kind, undefined, filter === 'subs' ? SUBSCRIPTIONS : undefined)}><Plus size={16} /> Add {isIncome ? 'income source' : 'expense'}</button>}
          />
        ) : (
          <div className="table-wrap">
            <table className="table rec-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="hide-sm">Category</th>
                  <th className="right">Amount</th>
                  <th className="hide-sm">Next date</th>
                  <th>This month</th>
                  <th className="right hide-sm">Active</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const s = status(r);
                  const o = current(r);
                  const next = o?.date ?? null;
                  const partial = !!o && o.paidAmount > 0;
                  // This month's already settled: don't offer to pay next month's from here.
                  const canPay = !!o && (partial || s.tone !== 'good');
                  return (
                    <tr key={r.id} className={r.active ? '' : 'inactive'} onClick={() => ui.openRecurring(kind, r)}>
                      <td>
                        <div className="cell-name">
                          <CategoryIcon kind={kind} category={r.category} />
                          <div>
                            <span className="row-title">{r.name}{r.passive && <span className="tag">Passive</span>}</span>
                            <span className="row-sub show-sm">{r.category}</span>
                          </div>
                        </div>
                      </td>
                      <td className="hide-sm muted">{r.category}</td>
                      <td className="right">
                        <span className="num strong">{fmt(r.amount)}</span>
                        <span className="row-sub">{FREQUENCY_SUFFIX[r.frequency]}</span>
                      </td>
                      <td className="hide-sm muted">{next ? fmtDate(next, next.getFullYear() !== f.today.getFullYear()) : 'Not due'}</td>
                      <td onClick={(e) => canPay && e.stopPropagation()}>
                        <div className="pay-cell">
                          {partial && o ? (
                            <span className="pay-progress">
                              <span className="row-sub">{fmt(o.paidAmount)} of {fmt(o.r.amount)} {isIncome ? 'received' : 'paid'}</span>
                              <span className="progress" aria-label={`${Math.round((o.paidAmount / o.r.amount) * 100)}% ${isIncome ? 'received' : 'paid'}`}>
                                <span style={{ width: `${(o.paidAmount / o.r.amount) * 100}%` }} />
                              </span>
                            </span>
                          ) : (
                            <span className={`chip ${s.tone}`}>{s.label}</span>
                          )}
                          {canPay && o && (
                            <span className="row-actions always">
                              <button type="button" className="mini-btn" onClick={() => settle.full(o)} title={`${fmt(o.remaining)} for ${fmtDate(o.iso, true)}`}>
                                <Check size={13} strokeWidth={2.6} /> {isIncome ? 'Received' : 'Paid'}
                              </button>
                              <button type="button" className="mini-btn ghost" onClick={() => settle.partial(o)} title={`Record part of the ${fmtDate(o.iso, true)} ${isIncome ? 'income' : 'payment'}`}>
                                Part
                              </button>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="right hide-sm" onClick={(e) => e.stopPropagation()}>
                        <Switch checked={r.active} onChange={(v) => updateRecurring({ ...r, active: v })} label={`${r.name} active`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="muted small page-note">
        &ldquo;{isIncome ? 'Received' : 'Paid'}&rdquo; records the next due date in full; &ldquo;Part&rdquo; records only some of it, and the rest stays due. Both update your balance.
      </p>
    </div>
  );
}
