import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import { StoreProvider, useCloud } from './lib/store';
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
  if (!cloud.ready) return <div className="splash" aria-busy="true" aria-label="Loading" />;
  if (cloud.recovering) return <Login setNewPassword />;
  if (!cloud.email) return <Login />;
  return <>{children}</>;
}

// HashRouter keeps routing working on any static host and inside a future Android (Capacitor) build.
export default function App() {
  return (
    <ErrorBoundary>
    <StoreProvider>
      <ThemeSync />
      <AuthGate>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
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
      </AuthGate>
    </StoreProvider>
    </ErrorBoundary>
  );
}
