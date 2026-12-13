import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, BellRing, CalendarClock, Check, ChevronRight, Leaf, Pencil, PiggyBank, Sparkles, Tv, Wallet } from 'lucide-react';
import { CategoryBars, ForecastChart } from '../components/charts';
import { useSettle } from '../components/settle';
import { Card, CategoryIcon, Empty, Stat } from '../components/ui';
import { useUI } from '../components/uiContext';
import { byDateDesc, categoryTotals, useFinance } from '../lib/finance';
import { diffDays, fmtDate, fmtMonthLong, relativeDue } from '../lib/dates';
import { fmt, fmtFlow } from '../lib/money';
import { goalSaved } from '../lib/ops';
import { sampleData } from '../lib/sample';
import { useCloud, useStore } from '../lib/store';
import type { Occurrence } from '../lib/schedule';

function UpcomingRow({ o, today }: { o: Occurrence; today: Date }) {
  const settle = useSettle();
  const overdue = diffDays(o.date, today) < 0;
  return (
    <li className="row-item">
      <CategoryIcon kind={o.r.kind} category={o.r.category} />
      <div className="row-main">
        <span className="row-title">{o.r.name}{o.r.person ? <span className="muted"> · {o.r.person}</span> : null}</span>
        <span className={`row-sub ${overdue ? 'neg' : ''}`}>
          {relativeDue(o.date, today)}
          {o.paidAmount > 0 ? ` · ${fmt(o.paidAmount)} paid` : ''}
        </span>
      </div>
      <div className="row-end">
        <span className={`amount ${o.r.kind === 'income' ? 'pos' : ''}`}>{fmtFlow(o.remaining, o.r.kind)}</span>
        <span className="row-actions">
          <button type="button" className="mini-btn ghost" onClick={() => settle.partial(o)} title="Record part of it">Part</button>
          <button type="button" className="mini-btn" onClick={() => settle.full(o)} title={o.r.kind === 'income' ? 'Mark as received' : 'Mark as paid'}>
            <Check size={13} strokeWidth={2.6} /> {o.r.kind === 'income' ? 'Received' : 'Paid'}
          </button>
        </span>
      </div>
    </li>
  );
}

function AttentionCard({ alerts, today }: { alerts: Occurrence[]; today: Date }) {
  const sum = (kind: 'income' | 'expense') => alerts.filter((o) => o.r.kind === kind).reduce((t, o) => t + o.remaining, 0);
  const toGet = sum('income');
  const toPay = sum('expense');
  const late = alerts.filter((o) => diffDays(o.date, today) < 0).length;
  const n = alerts.length;
  return (
    <section className="attention span-12" aria-label="Needs attention">
      <header className="attention-head">
        <span className="attention-icon" aria-hidden="true"><BellRing size={18} /></span>
        <div className="attention-titles">
          <h2>{n === 1 ? '1 payment needs attention' : `${n} payments need attention`}</h2>
          <p className="attention-sum">
            {toGet > 0 && <span className="pos">{fmt(toGet)} to receive</span>}
            {toPay > 0 && <span>{fmt(toPay)} to pay</span>}
            {late > 0 && <span className="neg">{late} overdue</span>}
          </p>
        </div>
        <Link to="/payments" className="attention-all" aria-label="View all payments"><span className="label">View all</span><ChevronRight size={16} /></Link>
      </header>
      <ul className="list attention-list">
        {alerts.slice(0, 4).map((o) => (
          <UpcomingRow key={`${o.r.id}-${o.iso}`} o={o} today={today} />
        ))}
      </ul>
      {n > 4 && <Link to="/payments" className="attention-more">+ {n - 4} more</Link>}
    </section>
  );
}

export default function Dashboard() {
  const { data, replaceData } = useStore();
  const cloud = useCloud();
  const ui = useUI();
  const f = useFinance();

  const isEmpty = data.recurring.length === 0 && data.transactions.length === 0 && data.savings.length === 0 && data.settings.balanceAdjustment === 0;
  const delta = f.expectedAll - f.balance;
  const recent = [...data.transactions].sort(byDateDesc).slice(0, 6);
  const cats = categoryTotals(f.monthTx, 'expense');
  const alertIds = new Set(f.alerts.map((o) => `${o.r.id}|${o.iso}`));
  const later = f.upcoming.filter((o) => !alertIds.has(`${o.r.id}|${o.iso}`));

  if (isEmpty) {
    return (
      <div className="welcome card">
        <div className="welcome-icon"><Wallet size={28} /></div>
        <h2>Let&rsquo;s set up your money picture</h2>
        <p className="muted">A few steps, and the dashboard will show where your money comes from, where it goes, and what you&rsquo;ll have left.</p>
        <ol className="steps">
          <li>
            <span className="step-n">1</span>
            <div><strong>Enter your current balance</strong><p className="muted">What your account holds today.</p></div>
            <button type="button" className="btn" onClick={ui.openBalance}>Set balance</button>
          </li>
          <li>
            <span className="step-n">2</span>
            <div><strong>Add where money comes from</strong><p className="muted">Salary, freelance, and passive income like rent or YouTube.</p></div>
            <button type="button" className="btn" onClick={() => ui.openRecurring('income')}>Add income</button>
          </li>
          <li>
            <span className="step-n">3</span>
            <div><strong>Add bills and subscriptions</strong><p className="muted">Rent, utilities, YouTube Premium, Netflix…</p></div>
            <button type="button" className="btn" onClick={() => ui.openRecurring('expense')}>Add bill</button>
          </li>
          <li>
            <span className="step-n">4</span>
            <div><strong>Add money owed</strong><p className="muted">Client payments you&rsquo;re waiting for, and payments you have to make.</p></div>
            <button type="button" className="btn" onClick={() => ui.openDue('income')}>Add payment</button>
          </li>
        </ol>
        <div className="welcome-alt">
          {cloud.configured && !cloud.email && (
            <>
              <Link to="/settings" className="btn btn-ghost">Already using it on another device? Sign in</Link>
              <span className="muted">·</span>
            </>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => replaceData({ ...sampleData(), settings: { ...sampleData().settings, theme: data.settings.theme, userName: data.settings.userName } })}>
            <Sparkles size={16} /> Load sample data
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dash">
      {f.alerts.length > 0 && <AttentionCard alerts={f.alerts} today={f.today} />}

      <section className="hero">
        <div className="hero-top">
          <span className="hero-label">Current balance</span>
          <button type="button" className="hero-edit" onClick={ui.openBalance}>
            <Pencil size={14} /> Update
          </button>
        </div>
        <div className="hero-value">{fmt(f.balance)}</div>
        <div className="hero-foot">
          <div>
            <span className="hero-sub-label">Expected after everything</span>
            <span className="hero-sub-value">{fmt(f.expectedAll)}</span>
          </div>
          <span className={`hero-delta ${delta >= 0 ? 'up' : 'down'}`}>
            {delta >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}
            {fmt(Math.abs(delta))} {delta >= 0 ? 'more' : 'less'}
          </span>
        </div>
        <p className="hero-note">
          {fmt(f.savingsPot)} in savings · {fmt(f.netWorth)} in total
        </p>
      </section>

      <div className="stats">
        <Stat label="Received this month" value={fmt(f.received)} icon={<ArrowDownLeft size={16} />} sub={<>{fmt(f.pendingIncome)} still expected</>} />
        <Stat label="Spent this month" value={fmt(f.spent)} icon={<ArrowUpRight size={16} />} sub={<>{fmt(f.pendingExpense)} still to pay</>} />
        <Stat label="Saved this month" value={fmt(f.savedThisMonth)} tone={f.savedThisMonth >= 0 ? 'pos' : 'neg'} icon={<PiggyBank size={16} />} sub={<>{fmt(f.savingsPot)} in savings</>} />
        <Stat label="Passive income" value={fmt(f.monthlyPassive)} icon={<Leaf size={16} />} sub={<>per month · {fmt(f.passiveReceived)} received this month</>} />
      </div>

      <Card title="Where you'll end up" className="span-4 breakdown">
        <dl className="calc">
          <div><dt>Current balance</dt><dd>{fmt(f.balance)}</dd></div>
          <div><dt><Link to="/payments" className="link-plain">Owed to you</Link></dt><dd className="pos">+ {fmt(f.owedToMe)}</dd></div>
          <div><dt><Link to="/payments" className="link-plain">You owe</Link></dt><dd className="neg">− {fmt(f.owedByMe)}</dd></div>
          <div><dt>Income still due this month</dt><dd className="pos">+ {fmt(f.repeatingIncomeLeft)}</dd></div>
          <div><dt>Bills still due this month</dt><dd className="neg">− {fmt(f.repeatingExpenseLeft)}</dd></div>
          <div className="total"><dt>Expected balance</dt><dd>{fmt(f.expectedAll)}</dd></div>
          <div><dt><Link to="/savings" className="link-plain">In savings</Link></dt><dd>+ {fmt(f.savingsPot)}</dd></div>
          <div className="total grand"><dt>Everything you&rsquo;ll have</dt><dd>{fmt(f.netWorth)}</dd></div>
        </dl>
      </Card>

      <Card title="Balance forecast" aside={<span className="muted small">If income and bills arrive as planned</span>} className="span-8">
        <ForecastChart data={f.forecast} />
      </Card>

      <Card title="Coming up" aside={<span className="muted small">Next 30 days</span>} className="span-4 upcoming">
        {later.length === 0 ? (
          <Empty icon={<CalendarClock size={22} />} title="All clear" text={f.alerts.length ? 'Everything due soon is listed above.' : 'No income or bills in the next 30 days.'} />
        ) : (
          <ul className="list">
            {later.slice(0, 5).map((o) => (
              <UpcomingRow key={`${o.r.id}-${o.iso}`} o={o} today={f.today} />
            ))}
          </ul>
        )}
        {later.length > 5 && <Link to="/payments" className="link more-link">+{later.length - 5} more coming up</Link>}
      </Card>

      <Card title="Subscriptions" aside={<Link to="/expenses" className="link">Manage</Link>} className="span-4">
        {f.subs.length === 0 ? (
          <Empty icon={<Tv size={22} />} title="No subscriptions" text="Add YouTube Premium, Netflix and others under Bills & Subscriptions." />
        ) : (
          <>
            <div className="subs-total">
              <div><span className="muted small">Per month</span><strong>{fmt(f.monthlySubs)}</strong></div>
              <div><span className="muted small">Per year</span><strong>{fmt(f.monthlySubs * 12)}</strong></div>
            </div>
            <ul className="list">
              {f.subs.slice(0, 6).map(({ r, monthly, next }) => (
                <li key={r.id} className="row-item">
                  <CategoryIcon kind="expense" category={r.category} size="sm" />
                  <div className="row-main">
                    <span className="row-title">{r.name}</span>
                    <span className="row-sub">{next ? `Next ${fmtDate(next)}` : 'Nothing due'}</span>
                  </div>
                  <span className="amount">{fmt(monthly)}<span className="muted small">/mo</span></span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card title="Spending by category" aside={<span className="muted small">{fmtMonthLong(f.today)}</span>} className="span-4">
        {cats.length === 0 ? <Empty icon={<ArrowUpRight size={22} />} title="No spending yet" text="Expenses you add this month will show up here." /> : <CategoryBars data={cats} limit={6} />}
      </Card>

      <Card title="Savings goals" aside={<Link to="/savings" className="link">Open savings</Link>} className="span-6">
        {data.goals.length === 0 ? (
          <Empty icon={<PiggyBank size={22} />} title="No goals yet" text="Create a goal on the Savings page and track your progress here." />
        ) : (
          <ul className="mini-goals">
            {data.goals.slice(0, 4).map((g) => {
              const saved = goalSaved(data, g.id);
              const pct = Math.min(100, (saved / g.target) * 100);
              return (
                <li key={g.id}>
                  <div className="cat-bars-text">
                    <span>{g.name}</span>
                    <span className="num">{fmt(saved)} <span className="muted">/ {fmt(g.target)}</span></span>
                  </div>
                  <div className="progress"><span style={{ width: `${pct}%` }} className={pct >= 100 ? 'done' : ''} /></div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card title="Recent transactions" aside={<Link to="/transactions" className="link">View all</Link>} className="span-6">
        {recent.length === 0 ? (
          <Empty icon={<ArrowDownLeft size={22} />} title="No transactions yet" text="Add your first one with the + button." />
        ) : (
          <ul className="list">
            {recent.map((t) => (
              <li key={t.id}>
                <button type="button" className="row-item row-btn" onClick={() => ui.openTransaction(t)}>
                  <CategoryIcon kind={t.kind} category={t.category} />
                  <div className="row-main">
                    <span className="row-title">{t.note || t.category}</span>
                    <span className="row-sub">{t.category}{t.passive ? ' · Passive' : ''} · {fmtDate(t.date)}</span>
                  </div>
                  <span className={`amount ${t.kind === 'income' ? 'pos' : ''}`}>{fmtFlow(t.amount, t.kind)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
