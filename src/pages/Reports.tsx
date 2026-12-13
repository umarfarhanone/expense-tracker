import { useMemo, useState } from 'react';
import { ChartColumn } from '../components/icons';
import { CategoryBars, MonthlyBars } from '../components/charts';
import { Card, Empty, Segmented, Stat } from '../components/ui';
import { categoryTotals, monthlyTotals, useToday } from '../lib/finance';
import { addMonths, monthKey, parseISO } from '../lib/dates';
import { fmt } from '../lib/money';
import { useStore } from '../lib/store';

type Range = '3' | '6' | '12';

export default function Reports() {
  const { data } = useStore();
  const [range, setRange] = useState<Range>('6');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const n = Number(range);

  const todayIso = useToday();
  const months = useMemo(() => monthlyTotals(data.transactions, n, parseISO(todayIso)), [data.transactions, n, todayIso]);
  const periodTx = useMemo(() => {
    const from = monthKey(addMonths(parseISO(todayIso), -(n - 1)));
    const to = todayIso.slice(0, 7);
    return data.transactions.filter((t) => t.date.slice(0, 7) >= from && t.date.slice(0, 7) <= to);
  }, [data.transactions, n, todayIso]);
  const cats = useMemo(() => categoryTotals(periodTx, 'expense'), [periodTx]);
  const incomeCats = useMemo(() => categoryTotals(periodTx, 'income'), [periodTx]);

  const income = months.reduce((a, m) => a + m.income, 0);
  const expense = months.reduce((a, m) => a + m.expense, 0);
  const rate = income > 0 ? (income - expense) / income : 0;
  const top = cats[0];

  if (data.transactions.length === 0) {
    return (
      <Card>
        <Empty icon={<ChartColumn size={22} />} title="No data to report yet" text="Reports fill in as you add transactions or mark bills as paid." />
      </Card>
    );
  }

  return (
    <div className="page">
      <div className="toolbar">
        <Segmented label="Period" value={range} onChange={setRange} options={[{ value: '3', label: '3 months' }, { value: '6', label: '6 months' }, { value: '12', label: '12 months' }]} />
      </div>

      <div className="stats">
        <Stat label="Total income" value={fmt(income)} tone="pos" sub={`Last ${n} months`} />
        <Stat label="Total spent" value={fmt(expense)} sub={`Avg ${fmt(expense / n)} a month`} />
        <Stat label="Saved" value={fmt(income - expense)} tone={income - expense >= 0 ? 'pos' : 'neg'} sub={`${Math.round(rate * 100)}% of income`} />
        <Stat label="Biggest category" value={top ? top.category : 'None yet'} sub={top ? `${fmt(top.amount)} · ${Math.round(top.share * 100)}% of spending` : 'No spending'} />
      </div>

      <Card
        title="Income vs expenses"
        className="span-12"
        aside={<Segmented label="View" value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />}
      >
        {view === 'chart' ? (
          <MonthlyBars data={months} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Month</th><th className="right">Income</th><th className="right">Expenses</th><th className="right">Net</th><th className="right">Saved</th></tr>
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
              <tfoot>
                <tr><td>Total</td><td className="right num">{fmt(income)}</td><td className="right num">{fmt(expense)}</td><td className={`right num ${income - expense >= 0 ? 'pos' : 'neg'}`}>{fmt(income - expense)}</td><td className="right num muted">{Math.round(rate * 100)}%</td></tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <div className="grid-2">
        <Card title="Where the money went" aside={<span className="muted small">Last {n} months</span>}>
          {cats.length ? <CategoryBars data={cats} limit={8} /> : <p className="muted">No spending in this period.</p>}
        </Card>
        <Card title="Where the money came from" aside={<span className="muted small">Last {n} months</span>}>
          {incomeCats.length ? (
            <ul className="list">
              {incomeCats.map((c) => (
                <li key={c.category} className="row-item">
                  <div className="row-main">
                    <span className="row-title">{c.category}</span>
                    <span className="row-sub">{Math.round(c.share * 100)}% of income</span>
                  </div>
                  <span className="amount pos">{fmt(c.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No income in this period.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
