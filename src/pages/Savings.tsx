import { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, PiggyBank, Plus, Target } from '../components/icons';
import { SavingsBars } from '../components/charts';
import { Card, Empty, Segmented, Stat } from '../components/ui';
import { useUI } from '../components/uiContext';
import { byDateDesc, monthlyTotals, useFinance } from '../lib/finance';
import { diffDays, fmtDate, parseISO } from '../lib/dates';
import { fmt } from '../lib/money';
import { goalSaved } from '../lib/ops';
import { useStore } from '../lib/store';

export default function Savings() {
  const { data } = useStore();
  const f = useFinance();
  const ui = useUI();
  const [view, setView] = useState<'chart' | 'table'>('chart');

  const months = useMemo(() => monthlyTotals(data.transactions, 12, f.today), [data.transactions, f.today]);
  const last6 = months.slice(-6);
  const avg = last6.reduce((a, m) => a + m.net, 0) / last6.length;
  const rate = f.received > 0 ? f.savedThisMonth / f.received : 0;
  const allocated = data.goals.reduce((a, g) => a + goalSaved(data, g.id), 0);
  const general = f.savingsPot - allocated;
  const moves = [...data.savings].sort(byDateDesc);
  const goalName = (id?: string) => data.goals.find((g) => g.id === id)?.name ?? 'General savings';

  return (
    <div className="page">
      <div className="stats">
        <Stat label="In savings" value={fmt(f.savingsPot)} icon={<PiggyBank size={16} />} sub={`${fmt(general)} general · ${fmt(allocated)} in goals`} />
        <Stat label="Saved this month" value={fmt(f.savedThisMonth)} tone={f.savedThisMonth >= 0 ? 'pos' : 'neg'} sub={`${Math.round(rate * 100)}% of ${fmt(f.received)} received`} />
        <Stat label="Average per month" value={fmt(avg)} tone={avg >= 0 ? 'pos' : 'neg'} sub="Last 6 months" />
        <Stat label="Planned per month" value={fmt(f.monthlyIncome - f.monthlyExpense)} sub="Regular income − regular bills" />
      </div>

      <Card
        title="Saved each month"
        aside={
          <div className="card-aside-row">
            <span className="muted small">Money in − money out</span>
            <Segmented label="View" value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
          </div>
        }
      >
        {view === 'chart' ? (
          <SavingsBars data={months} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Month</th><th className="right">Money in</th><th className="right">Money out</th><th className="right">Saved</th><th className="right">Rate</th></tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => (
                  <tr key={m.key}>
                    <td>{m.longLabel}</td>
                    <td className="right num">{fmt(m.income)}</td>
                    <td className="right num">{fmt(m.expense)}</td>
                    <td className={`right num ${m.net >= 0 ? 'pos' : 'neg'}`}>{fmt(m.net)}</td>
                    <td className="right num muted">{m.income ? `${Math.round((m.net / m.income) * 100)}%` : 'n/a'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title="Goals"
        aside={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => ui.openGoal()}>
            <Plus size={15} strokeWidth={2.4} /> New goal
          </button>
        }
      >
        {data.goals.length === 0 ? (
          <Empty icon={<Target size={22} />} title="No goals yet" text="Set a target, like an emergency fund or a new phone, and track how close you are." action={<button type="button" className="btn btn-primary" onClick={() => ui.openGoal()}><Plus size={16} /> New goal</button>} />
        ) : (
          <div className="goals">
            {data.goals.map((g) => {
              const saved = goalSaved(data, g.id);
              const pct = Math.min(100, (saved / g.target) * 100);
              const left = Math.max(0, g.target - saved);
              const monthsLeft = g.deadline ? Math.max(1, Math.ceil(diffDays(parseISO(g.deadline), f.today) / 30.4)) : null;
              const late = g.deadline && diffDays(parseISO(g.deadline), f.today) < 0 && left > 0;
              return (
                <div key={g.id} className="goal">
                  <button type="button" className="goal-head" onClick={() => ui.openGoal(g)}>
                    <span className="goal-name">{g.name}</span>
                    <span className="muted small">{left === 0 ? 'Reached' : g.deadline ? `by ${fmtDate(g.deadline, true)}` : 'No deadline'}</span>
                  </button>
                  <div className="goal-amounts">
                    <strong>{fmt(saved)}</strong>
                    <span className="muted"> of {fmt(g.target)}</span>
                  </div>
                  <div className="progress lg" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.name} progress`}>
                    <span style={{ width: `${pct}%` }} className={left === 0 ? 'done' : ''} />
                  </div>
                  <div className="goal-foot">
                    <span className="small muted">
                      {left === 0 ? `${Math.round(pct)}% · goal reached` : late ? <span className="neg">Deadline passed · {fmt(left)} to go</span> : monthsLeft ? `${Math.round(pct)}% · save ${fmt(left / monthsLeft)}/month to make it` : `${Math.round(pct)}% · ${fmt(left)} to go`}
                    </span>
                    <span className="goal-actions">
                      <button type="button" className="mini-btn" onClick={() => ui.openSavings('in', g.id)}>
                        <Plus size={13} strokeWidth={2.6} /> Add
                      </button>
                      {saved > 0 && (
                        <button type="button" className="mini-btn ghost" onClick={() => ui.openSavings('out', g.id)}>
                          Withdraw
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card
        title="Savings history"
        aside={
          <div className="card-aside-row">
            <button type="button" className="btn btn-sm" onClick={() => ui.openSavings('out')} disabled={f.savingsPot <= 0}>
              <ArrowUpFromLine size={15} /> Withdraw
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => ui.openSavings('in')}>
              <ArrowDownToLine size={15} /> Move to savings
            </button>
          </div>
        }
      >
        {moves.length === 0 ? (
          <Empty icon={<PiggyBank size={22} />} title="Nothing in savings yet" text="Move money aside from your balance. It stays out of your spending money until you withdraw it." />
        ) : (
          <ul className="list">
            {moves.slice(0, 50).map((s) => (
              <li key={s.id}>
                <button type="button" className="row-item row-btn" onClick={() => ui.openSavings(s.amount >= 0 ? 'in' : 'out', s.goalId, s)}>
                  <span className={`cat-icon ${s.amount >= 0 ? 'income' : 'expense'}`} aria-hidden="true">
                    {s.amount >= 0 ? <ArrowDownToLine size={18} /> : <ArrowUpFromLine size={18} />}
                  </span>
                  <div className="row-main">
                    <span className="row-title">{s.note || (s.amount >= 0 ? 'Moved to savings' : 'Withdrawn')}</span>
                    <span className="row-sub">{goalName(s.goalId)} · {fmtDate(s.date, true)}</span>
                  </div>
                  <span className={`amount ${s.amount >= 0 ? 'pos' : ''}`}>{s.amount >= 0 ? '+' : '−'}{fmt(Math.abs(s.amount))}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
