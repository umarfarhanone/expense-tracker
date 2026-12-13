import { useMemo, useState } from 'react';
import { Check, HandCoins, Plus } from '../components/icons';
import { useSettle } from '../components/settle';
import { Card, CategoryIcon, Empty, Segmented, Stat } from '../components/ui';
import { useUI } from '../components/uiContext';
import { isOnce, useFinance } from '../lib/finance';
import { diffDays, fmtDate, relativeDue } from '../lib/dates';
import { fmt } from '../lib/money';
import { onceStatus, type Occurrence } from '../lib/schedule';
import { useStore } from '../lib/store';

type Tab = 'receive' | 'pay' | 'settled';

export default function Payments() {
  const { data } = useStore();
  const f = useFinance();
  const ui = useUI();
  const settle = useSettle();
  const [tab, setTab] = useState<Tab>('receive');

  const all = useMemo(() => data.recurring.filter((r) => isOnce(r) && r.active).map((r) => onceStatus(r, f.paid)), [data.recurring, f.paid]);
  const open = all.filter((o) => !o.paid).sort((a, b) => a.date.getTime() - b.date.getTime());
  const toReceive = open.filter((o) => o.r.kind === 'income');
  const toPay = open.filter((o) => o.r.kind === 'expense');
  const settled = all.filter((o) => o.paid);
  const lastPaid = (o: Occurrence) =>
    data.transactions.filter((t) => t.recurringId === o.r.id).reduce((m, t) => (t.date > m ? t.date : m), o.iso);
  settled.sort((a, b) => (lastPaid(a) < lastPaid(b) ? 1 : -1));

  const overdue = (xs: Occurrence[]) => xs.filter((o) => diffDays(o.date, f.today) < 0).length;
  const list = tab === 'receive' ? toReceive : tab === 'pay' ? toPay : settled;

  return (
    <div className="page">
      <div className="stats stats-3">
        <Stat label="Owed to you" value={fmt(f.owedToMe)} tone="pos" sub={<>{toReceive.length} open{overdue(toReceive) ? <span className="neg"> · {overdue(toReceive)} overdue</span> : ''}</>} />
        <Stat label="You owe" value={fmt(f.owedByMe)} sub={<>{toPay.length} open{overdue(toPay) ? <span className="neg"> · {overdue(toPay)} overdue</span> : ''}</>} />
        <Stat label="Net when all settled" value={fmt(f.owedToMe - f.owedByMe)} tone={f.owedToMe - f.owedByMe >= 0 ? 'pos' : 'neg'} sub="Added to your expected balance" />
      </div>

      <Card
        title="One-time payments"
        aside={
          <div className="card-aside-row">
            <Segmented
              label="Show"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'receive', label: `To receive (${toReceive.length})` },
                { value: 'pay', label: `To pay (${toPay.length})` },
                { value: 'settled', label: 'Settled' },
              ]}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => ui.openDue(tab === 'pay' ? 'expense' : 'income')}>
              <Plus size={15} strokeWidth={2.4} /> Add
            </button>
          </div>
        }
      >
        {list.length === 0 ? (
          <Empty
            icon={<HandCoins size={22} />}
            title={tab === 'receive' ? 'Nobody owes you money' : tab === 'pay' ? 'Nothing to pay' : 'Nothing settled yet'}
            text={
              tab === 'receive'
                ? 'Add client payments and money people owe you. You get reminded before the due date.'
                : tab === 'pay'
                  ? 'Add one-time payments you have to make, like a repair, a fee or money you borrowed.'
                  : 'Payments you mark as paid or received show up here.'
            }
            action={
              tab !== 'settled' ? (
                <button type="button" className="btn btn-primary" onClick={() => ui.openDue(tab === 'pay' ? 'expense' : 'income')}>
                  <Plus size={16} /> Add {tab === 'receive' ? 'money owed to you' : 'payment to make'}
                </button>
              ) : undefined
            }
          />
        ) : (
          <ul className="list">
            {list.map((o) => {
              const n = diffDays(o.date, f.today);
              const tone = o.paid ? 'good' : n < 0 ? 'bad' : n <= data.settings.remindDaysBefore ? 'warn' : 'neutral';
              const label = o.paid ? (o.r.kind === 'income' ? 'Received' : 'Paid') : n < 0 ? 'Overdue' : n === 0 ? 'Due today' : n <= data.settings.remindDaysBefore ? 'Due soon' : 'Upcoming';
              const partial = o.paidAmount > 0 && !o.paid;
              return (
                <li key={o.r.id} className="due-row">
                  <button type="button" className="due-main" onClick={() => ui.openDue(o.r.kind, o.r)}>
                    <CategoryIcon kind={o.r.kind} category={o.r.category} />
                    <div className="row-main">
                      <span className="row-title">{o.r.name}</span>
                      <span className="row-sub">
                        {o.r.person ? `${o.r.kind === 'income' ? 'From' : 'To'} ${o.r.person} · ` : ''}
                        {o.paid ? `Settled ${fmtDate(lastPaid(o))}` : relativeDue(o.date, f.today)}
                      </span>
                      {partial && (
                        <span className="progress" aria-label={`${Math.round((o.paidAmount / o.r.amount) * 100)}% paid`}>
                          <span style={{ width: `${(o.paidAmount / o.r.amount) * 100}%` }} />
                        </span>
                      )}
                    </div>
                    <div className="row-end">
                      <span className={`amount ${o.r.kind === 'income' ? 'pos' : ''}`}>{fmt(o.paid ? o.r.amount : o.remaining)}</span>
                      {partial ? <span className="row-sub">{fmt(o.paidAmount)} of {fmt(o.r.amount)} done</span> : <span className={`chip ${tone}`}>{label}</span>}
                    </div>
                  </button>
                  {!o.paid && (
                    <div className="due-actions">
                      <button type="button" className="mini-btn" onClick={() => settle.full(o)}>
                        <Check size={13} strokeWidth={2.6} /> {o.r.kind === 'income' ? 'Received in full' : 'Paid in full'}
                      </button>
                      <button type="button" className="mini-btn ghost" onClick={() => settle.partial(o)}>
                        Part payment
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="muted small page-note">
        Open payments count towards your <strong>expected balance</strong> on the dashboard. Reminders start {data.settings.remindDaysBefore} day{data.settings.remindDaysBefore === 1 ? '' : 's'} before the due date (change it in Settings).
      </p>
    </div>
  );
}
