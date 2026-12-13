import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import { StoreProvider, useCloud } from './lib/store';
import Legal from './pages/Legal';
import Login from './pages/Login';
import type { ReactNode } from 'react';
import { ThemeSync } from './lib/theme';
import Dashboard from './pages/Dashboard';
import Payments from './pages/Payments';
import RecurringPage from './pages/RecurringPage';
import Savings from './pages/Savings';
import Reports from './pages/Reports';
import SettingsPage from './pages/SettingsPage';
import Transactions from './pages/Transactions';

/** With cloud sync set up, the app is only usable signed in, so everything is saved to the account. */
function AuthGate({ children }: { children: ReactNode }) {
  const cloud = useCloud();
  if (!cloud.configured) return <>{children}</>;
  if (!cloud.ready) return <AppSkeleton />;
  if (cloud.recovering) return <Login setNewPassword />;
  if (!cloud.email) return <Login />;
  return <>{children}</>;
}

/** Shown for the moment it takes to check the saved login: the shape of the app, so nothing jumps. */
function AppSkeleton() {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Loading">
      <aside className="sk-side">
        <span className="sk sk-brand" />
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="sk sk-nav" />)}
      </aside>
      <div className="sk-main">
        <span className="sk sk-title" />
        <span className="sk sk-sub" />
        <div className="sk-grid">
          <div className="sk-panel">
            <span className="sk sk-line short" />
            <span className="sk sk-big" />
            <span className="sk sk-line" />
          </div>
          <div className="sk-panel">
            {Array.from({ length: 5 }, (_, i) => <span key={i} className="sk sk-line" />)}
          </div>
          <div className="sk-panel tall">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="sk-row"><span className="sk sk-tag" /><span className="sk sk-line" /></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// HashRouter keeps routing working on any static host and inside a future Android (Capacitor) build.
export default function App() {
  return (
    <ErrorBoundary>
    <StoreProvider>
      <ThemeSync />
      <HashRouter>
        <Routes>
          <Route path="terms" element={<Legal doc="terms" />} />
          <Route path="privacy" element={<Legal doc="privacy" />} />
          <Route element={<AuthGate><Layout /></AuthGate>}>
            <Route index element={<Dashboard />} />
            <Route path="transactions" element={<Transactions />} />
            <Route path="income" element={<RecurringPage key="income" kind="income" />} />
            <Route path="expenses" element={<RecurringPage key="expense" kind="expense" />} />
            <Route path="payments" element={<Payments />} />
            <Route path="savings" element={<Savings />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
    </ErrorBoundary>
  );
}
