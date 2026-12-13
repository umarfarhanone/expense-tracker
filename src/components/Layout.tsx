import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ChartColumn,
  Cloud,
  CloudOff,
  HandCoins,
  LayoutDashboard,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  Sun,
  Wallet,
  X,
} from './icons';
import ErrorBoundary from './ErrorBoundary';
import { BalanceModal, DueModal, GoalModal, RecurringModal, SavingsModal, TransactionModal } from './forms';
import { UICtx, type UI } from './uiContext';
import { isOnce, useFinance } from '../lib/finance';
import { useReminders } from '../lib/reminders';
import { useCloud, useStore } from '../lib/store';
import { useResolvedTheme } from '../lib/theme';
import type { Goal, Kind, Recurring, SavingsMove, Transaction } from '../lib/types';

const NAV = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', short: 'Activity', icon: ArrowLeftRight },
  { to: '/payments', label: 'Payments owed', short: 'Payments', icon: HandCoins },
  { to: '/income', label: 'Income', short: 'Income', icon: Wallet },
  { to: '/expenses', label: 'Bills & Subscriptions', short: 'Bills', icon: Receipt },
  { to: '/savings', label: 'Savings', short: 'Savings', icon: PiggyBank },
  { to: '/reports', label: 'Reports', short: 'Reports', icon: ChartColumn },
];
const BOTTOM = ['/', '/transactions', '/payments', '/savings'];
const MORE = ['/income', '/expenses', '/reports'];

type Dialog =
  | { type: 'tx'; initial?: Transaction; preset?: Partial<Transaction> }
  | { type: 'rec'; kind: Kind; initial?: Recurring; presetCategory?: string }
  | { type: 'due'; kind: Kind; initial?: Recurring }
  | { type: 'sav'; direction: 'in' | 'out'; goalId?: string; initial?: SavingsMove }
  | { type: 'goal'; initial?: Goal }
  | { type: 'balance' }
  | null;

function SyncBadge() {
  const cloud = useCloud();
  if (!cloud.configured) return null;
  const map = {
    off: { icon: <CloudOff size={18} />, label: 'Not syncing: sign in from Settings' },
    syncing: { icon: <RefreshCw size={18} />, label: 'Syncing…' },
    synced: { icon: <Cloud size={18} />, label: 'Synced' },
    offline: { icon: <CloudOff size={18} />, label: 'Offline: changes will sync when you reconnect' },
    error: { icon: <CloudOff size={18} />, label: `Sync problem: ${cloud.error ?? ''}` },
  } as const;
  const s = map[cloud.status];
  return (
    <NavLink to="/settings" className={`icon-btn sync-${cloud.status}`} aria-label={s.label} title={s.label}>
      {s.icon}
    </NavLink>
  );
}

function Badge({ n }: { n?: number }) {
  return n ? <span className="nav-badge" aria-label={`${n} need attention`}>{n}</span> : null;
}

export default function Layout() {
  const { data, updateSettings, storageError } = useStore();
  const f = useFinance();
  const theme = useResolvedTheme();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [more, setMore] = useState(false);
  const close = useCallback(() => setDialog(null), []);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    setMore(false);
  }, [pathname]);

  useReminders(f.upcoming, f.alerts, f.today, data.settings.remindDaysBefore);

  const ui = useMemo<UI>(
    () => ({
      openTransaction: (initial, preset) => setDialog({ type: 'tx', initial, preset }),
      openRecurring: (kind, initial, presetCategory) => setDialog({ type: 'rec', kind, initial, presetCategory }),
      openDue: (kind, initial) => setDialog({ type: 'due', kind, initial }),
      openSavings: (direction, goalId, initial) => setDialog({ type: 'sav', direction, goalId, initial }),
      openGoal: (initial) => setDialog({ type: 'goal', initial }),
      openBalance: () => setDialog({ type: 'balance' }),
    }),
    [],
  );

  const badges: Record<string, number> = {
    '/payments': f.alerts.filter((o) => isOnce(o.r)).length,
    '/expenses': f.alerts.filter((o) => !isOnce(o.r) && o.r.kind === 'expense').length,
    '/income': f.alerts.filter((o) => !isOnce(o.r) && o.r.kind === 'income').length,
  };
  const moreBadge = MORE.reduce((a, p) => a + (badges[p] ?? 0), 0);

  const current = [...NAV, { to: '/settings', label: 'Settings' }].find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)));
  const toggleTheme = () => updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' });
  const name = data.settings.userName.trim();

  // The + button adds what fits the page you're on.
  const fab = pathname.startsWith('/payments')
    ? { label: 'Add payment owed', run: () => ui.openDue('income') }
    : pathname.startsWith('/savings')
      ? { label: 'Move money to savings', run: () => ui.openSavings('in') }
      : { label: 'Add transaction', run: () => ui.openTransaction() };

  return (
    <UICtx.Provider value={ui}>
      <div className="app">
        <aside className="sidebar">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Wallet size={18} strokeWidth={2.2} />
            </span>
            <span className="brand-name">Expense Tracker</span>
          </div>
          <nav className="nav" aria-label="Main">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === '/'}>
                <Icon size={18} strokeWidth={1.9} />
                <span>{label}</span>
                <Badge n={badges[to]} />
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-foot">
            <NavLink to="/settings">
              <Settings size={18} strokeWidth={1.9} />
              <span>Settings</span>
            </NavLink>
          </div>
        </aside>

        <div className="main">
          <header className="topbar">
            <div className="topbar-title">
              <h1>{current?.label ?? 'Expense Tracker'}</h1>
              <p className="muted">
                {pathname === '/' && name ? `Welcome back, ${name} · ` : ''}
                {f.today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <div className="topbar-actions">
              <SyncBadge />
              <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button type="button" className="btn btn-primary desktop-only" onClick={fab.run}>
                <Plus size={16} strokeWidth={2.4} /> {fab.label}
              </button>
            </div>
          </header>

          <main className="content">
            {storageError && (
              <div className="banner" role="alert">
                <AlertTriangle size={18} />
                <span>{storageError}</span>
              </div>
            )}
            <ErrorBoundary resetKey={pathname}>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>

        <nav className="bottom-nav" aria-label="Main">
          {NAV.filter((n) => BOTTOM.includes(n.to)).map(({ to, short, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <span className="bn-icon">
                <Icon size={20} strokeWidth={1.9} />
                <Badge n={badges[to]} />
              </span>
              <span>{short}</span>
            </NavLink>
          ))}
          <button type="button" className={MORE.some((p) => pathname.startsWith(p)) || pathname.startsWith('/settings') ? 'active' : ''} onClick={() => setMore(true)}>
            <span className="bn-icon">
              <Menu size={20} strokeWidth={1.9} />
              <Badge n={moreBadge} />
            </span>
            <span>More</span>
          </button>
        </nav>
        <button type="button" className="fab" onClick={fab.run} aria-label={fab.label}>
          <Plus size={24} strokeWidth={2.4} />
        </button>
      </div>

      {more && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setMore(false)}>
          <div className="modal sheet" role="dialog" aria-modal="true" aria-label="More">
            <div className="modal-head">
              <h2>More</h2>
              <button type="button" className="icon-btn" onClick={() => setMore(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <nav className="sheet-nav">
              {[...NAV.filter((n) => MORE.includes(n.to)), { to: '/settings', label: 'Settings', icon: Settings }].map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={() => setMore(false)}>
                  <Icon size={20} strokeWidth={1.9} />
                  <span>{label}</span>
                  <Badge n={badges[to]} />
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}

      {dialog?.type === 'tx' && <TransactionModal initial={dialog.initial} preset={dialog.preset} onClose={close} />}
      {dialog?.type === 'rec' && <RecurringModal kind={dialog.kind} initial={dialog.initial} presetCategory={dialog.presetCategory} onClose={close} />}
      {dialog?.type === 'due' && <DueModal kind={dialog.kind} initial={dialog.initial} onClose={close} />}
      {dialog?.type === 'sav' && <SavingsModal direction={dialog.direction} goalId={dialog.goalId} initial={dialog.initial} onClose={close} />}
      {dialog?.type === 'goal' && <GoalModal initial={dialog.initial} onClose={close} />}
      {dialog?.type === 'balance' && <BalanceModal onClose={close} />}
    </UICtx.Provider>
  );
}
