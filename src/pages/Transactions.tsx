import { useMemo, useState } from 'react';
import { ArrowLeftRight, Plus, Search } from '../components/icons';
import { Card, CategoryIcon, Empty, Segmented } from '../components/ui';
import { useUI } from '../components/uiContext';
import { categoriesFor } from '../lib/categories';
import { byDateDesc } from '../lib/finance';
import { fmtDayHeading, monthKey, todayDate } from '../lib/dates';
import { fmt, fmtFlow } from '../lib/money';
import { useStore } from '../lib/store';
import type { Kind, Transaction } from '../lib/types';

const PAGE = 200;

export default function Transactions() {
  const { data } = useStore();
  const ui = useUI();
  const [month, setMonth] = useState(monthKey(todayDate()));
  const [kind, setKind] = useState<'all' | Kind>('all');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');

  const allCats = useMemo(() => [...new Set([...categoriesFor('expense'), ...categoriesFor('income')])], []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.transactions
      .filter((t) => (!month || t.date.startsWith(month)) && (kind === 'all' || t.kind === kind) && (!category || t.category === category) && (!needle || t.note.toLowerCase().includes(needle) || t.category.toLowerCase().includes(needle)))
      .sort(byDateDesc);
  }, [data.transactions, month, kind, category, q]);

  // Render in pages so years of history (e.g. "all months") stays fast.
  const [limit, setLimit] = useState(PAGE);
  const filterKey = `${month}|${kind}|${category}|${q}`;
  const [prevKey, setPrevKey] = useState(filterKey);
  if (prevKey !== filterKey) {
    setPrevKey(filterKey);
    setLimit(PAGE);
  }

  const groups = useMemo(() => {
    const m = new Map<string, Transaction[]>();
    for (const t of filtered.slice(0, limit)) {
      const g = m.get(t.date);
      if (g) g.push(t);
      else m.set(t.date, [t]);
    }
    return [...m.entries()];
  }, [filtered, limit]);

  const income = filtered.filter((t) => t.kind === 'income').reduce((a, t) => a + t.amount, 0);
  const expense = filtered.filter((t) => t.kind === 'expense').reduce((a, t) => a + t.amount, 0);

  return (
    <div className="page">
      <div className="toolbar">
        <div className="search">
          <Search size={16} />
          <input placeholder="Search notes or categories" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search transactions" />
        </div>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {allCats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <Segmented label="Type" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'income', label: 'Income' }, { value: 'expense', label: 'Expenses' }]} />
      </div>

      <div className="summary-strip">
        <div><span className="muted small">Money in</span><strong className="pos">{fmt(income)}</strong></div>
        <div><span className="muted small">Money out</span><strong>{fmt(expense)}</strong></div>
        <div><span className="muted small">Net</span><strong className={income - expense >= 0 ? 'pos' : 'neg'}>{fmt(income - expense)}</strong></div>
        <div><span className="muted small">Transactions</span><strong>{filtered.length}</strong></div>
      </div>

      <Card>
        {groups.length === 0 ? (
          <Empty
            icon={<ArrowLeftRight size={22} />}
            title="No transactions found"
            text={data.transactions.length ? 'Try another month or clear the filters.' : 'Every rupee in or out of your account goes here.'}
            action={<button type="button" className="btn btn-primary" onClick={() => ui.openTransaction()}><Plus size={16} /> Add transaction</button>}
          />
        ) : (
          groups.map(([date, txs]) => {
            const net = txs.reduce((a, t) => a + (t.kind === 'income' ? t.amount : -t.amount), 0);
            return (
              <div key={date} className="day-group">
                <div className="day-head">
                  <span>{fmtDayHeading(date)}</span>
                  <span className="num">{net >= 0 ? '+' : ''}{fmt(net)}</span>
                </div>
                <ul className="list">
                  {txs.map((t) => (
                    <li key={t.id}>
                      <button type="button" className="row-item row-btn" onClick={() => ui.openTransaction(t)}>
                        <CategoryIcon kind={t.kind} category={t.category} />
                        <div className="row-main">
                          <span className="row-title">{t.note || t.category}</span>
                          <span className="row-sub">{t.category}{t.recurringId ? ' · Scheduled' : ''}</span>
                        </div>
                        <span className={`amount ${t.kind === 'income' ? 'pos' : ''}`}>{fmtFlow(t.amount, t.kind)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
        {filtered.length > limit && (
          <div className="show-more">
            <button type="button" className="btn" onClick={() => setLimit((l) => l + PAGE)}>
              Show more ({filtered.length - limit} left)
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}
