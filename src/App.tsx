import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import { StoreProvider } from './lib/store';
import { ThemeSync } from './lib/theme';
import Dashboard from './pages/Dashboard';
import Payments from './pages/Payments';
import RecurringPage from './pages/RecurringPage';
import Savings from './pages/Savings';
import Reports from './pages/Reports';
import SettingsPage from './pages/SettingsPage';
import Transactions from './pages/Transactions';

// HashRouter keeps routing working on any static host and inside a future Android (Capacitor) build.
export default function App() {
  return (
    <ErrorBoundary>
    <StoreProvider>
      <ThemeSync />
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
    </StoreProvider>
    </ErrorBoundary>
  );
}
