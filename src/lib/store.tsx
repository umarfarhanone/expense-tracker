import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, syncOnce } from './cloud';
import { canonical, merge } from './merge';
import * as ops from './ops';
import { DEFAULT_SETTINGS, sanitize } from './sanitize';
import type { AppData, Goal, Recurring, SavingsMove, Settings, Transaction } from './types';

export { netOf, uid } from './ops';

export const STORAGE_KEY = 'expense-tracker:v1';

export function emptyData(): AppData {
  return { version: 2, recurring: [], transactions: [], savings: [], goals: [], settings: { ...DEFAULT_SETTINGS }, deleted: {} };
}

function readStored(): AppData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    return null; // storage unavailable or corrupted: start fresh, never crash
  }
}

type New<T> = Omit<T, 'id' | 'updatedAt'>;

interface Store {
  data: AppData;
  balance: number;
  /** Set when the browser refused to save (storage full or blocked). */
  storageError: string | null;
  addRecurring: (r: New<Recurring>) => void;
  updateRecurring: (r: Recurring) => void;
  deleteRecurring: (id: string) => void;
  addTransaction: (t: New<Transaction>) => void;
  updateTransaction: (t: Transaction) => void;
  deleteTransaction: (id: string) => void;
  addSavingsMove: (s: New<SavingsMove>) => void;
  updateSavingsMove: (s: SavingsMove) => void;
  deleteSavingsMove: (id: string) => void;
  addGoal: (g: New<Goal>) => void;
  updateGoal: (g: Goal) => void;
  deleteGoal: (id: string) => void;
  setBalance: (amount: number) => void;
  updateSettings: (p: Partial<Settings>) => void;
  replaceData: (d: AppData) => void;
}

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline' | 'error';

interface Cloud {
  configured: boolean;
  email: string | null;
  status: SyncStatus;
  lastSynced: number | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, name?: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  syncNow: () => void;
  /** False until the saved login has been checked (avoids flashing the login screen). */
  ready: boolean;
  /** The user opened a password-reset link and must choose a new password. */
  recovering: boolean;
  resetPassword: (email: string) => Promise<string | null>;
  updatePassword: (password: string) => Promise<string | null>;
}

const Ctx = createContext<Store | null>(null);
const CloudCtx = createContext<Cloud | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => readStored() ?? emptyData());
  const [storageError, setStorageError] = useState<string | null>(null);
  const lastWritten = useRef<string | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  /* ---------- this device ---------- */

  useEffect(() => {
    const json = JSON.stringify(data);
    if (json === lastWritten.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, json);
      lastWritten.current = json;
      setStorageError(null);
    } catch {
      setStorageError('Your browser could not save the latest changes (storage is full or blocked). Download a backup from Settings so nothing is lost.');
    }
  }, [data]);

  // Another tab changed the data: merge it in instead of overwriting it later.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue || e.newValue === lastWritten.current) return;
      try {
        const d = sanitize(JSON.parse(e.newValue));
        if (d) setData((cur) => merge(cur, d));
      } catch {
        /* ignore malformed writes */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /* ---------- cloud sync ---------- */

  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [recovering, setRecovering] = useState(false);
  const [status, setStatus] = useState<SyncStatus>('off');
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncedCanon = useRef<string | null>(null);
  const running = useRef(false);
  const again = useRef(false);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data: s }) => setSession(s.session))
      .finally(() => setReady(true));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const sync = useCallback(async () => {
    if (!supabase || !userId) return;
    if (running.current) {
      again.current = true;
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('offline');
      return;
    }
    running.current = true;
    setStatus('syncing');
    try {
      do {
        again.current = false;
        const merged = await syncOnce(supabase, userId, dataRef.current);
        syncedCanon.current = canonical(merged);
        // Merge again: the user may have made edits while we were talking to the server.
        setData((cur) => {
          const next = merge(cur, merged);
          return canonical(next) === canonical(cur) ? cur : next;
        });
      } while (again.current);
      setStatus('synced');
      setLastSynced(Date.now());
      setSyncError(null);
    } catch (e) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      setStatus(offline ? 'offline' : 'error');
      setSyncError(offline ? null : e instanceof Error ? e.message : 'Sync failed');
    } finally {
      running.current = false;
    }
  }, [userId]);

  // Push local edits shortly after they happen.
  useEffect(() => {
    if (!userId) return;
    if (syncedCanon.current === canonical(data)) return;
    const id = window.setTimeout(sync, 1200);
    return () => window.clearTimeout(id);
  }, [data, userId, sync]);

  // Pull other devices' edits: live updates, on focus, when back online, and every minute.
  useEffect(() => {
    if (!supabase || !userId) {
      setStatus('off');
      syncedCanon.current = null;
      return;
    }
    const client = supabase;
    sync();
    const channel = client
      .channel(`user_data:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_data', filter: `user_id=eq.${userId}` }, () => sync())
      .subscribe();
    const onWake = () => document.visibilityState === 'visible' && sync();
    const onOnline = () => sync();
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('online', onOnline);
    const id = window.setInterval(sync, 60_000);
    return () => {
      client.removeChannel(channel);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('online', onOnline);
      window.clearInterval(id);
    };
  }, [userId, sync]);

  const signupName = typeof session?.user.user_metadata?.name === 'string' ? session.user.user_metadata.name.trim() : '';
  useEffect(() => {
    if (signupName) setData((d) => (d.settings.userName.trim() ? d : ops.updateSettings(d, { userName: signupName })));
  }, [signupName]);

  const cloud = useMemo<Cloud>(
    () => ({
      configured: !!supabase,
      email: session?.user.email ?? null,
      status,
      lastSynced,
      error: syncError,
      signIn: async (email, password) => {
        if (!supabase) return 'Cloud sync is not set up.';
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return error ? error.message : null;
      },
      signUp: async (email, password, name) => {
        if (!supabase) return 'Cloud sync is not set up.';
        const { data: res, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: location.origin + location.pathname, data: name ? { name } : undefined },
        });
        if (error) return error.message;
        return res.session ? null : 'CHECK_EMAIL';
      },
      signOut: async () => {
        if (!supabase) return;
        // Save the latest changes to the account first, then clear this device so the next person
        // to sign in here doesn't see (or merge in) this account's data.
        await sync().catch(() => {});
        await supabase.auth.signOut();
        syncedCanon.current = null;
        setData(emptyData());
      },
      syncNow: () => void sync(),
      ready,
      recovering,
      resetPassword: async (email) => {
        if (!supabase) return 'Cloud sync is not set up.';
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        return error ? error.message : null;
      },
      updatePassword: async (password) => {
        if (!supabase) return 'Cloud sync is not set up.';
        const { error } = await supabase.auth.updateUser({ password });
        if (!error) setRecovering(false);
        return error ? error.message : null;
      },
    }),
    [session, status, lastSynced, syncError, sync, ready, recovering],
  );

  /* ---------- actions ---------- */

  const value = useMemo<Store>(
    () => ({
      data,
      balance: ops.balanceOf(data),
      storageError,
      addRecurring: (r) => setData((d) => ops.addRecurring(d, r)),
      updateRecurring: (r) => setData((d) => ops.updateRecurring(d, r)),
      deleteRecurring: (id) => setData((d) => ops.deleteRecurring(d, id)),
      addTransaction: (t) => setData((d) => ops.addTransaction(d, t)),
      updateTransaction: (t) => setData((d) => ops.updateTransaction(d, t)),
      deleteTransaction: (id) => setData((d) => ops.deleteTransaction(d, id)),
      addSavingsMove: (s) => setData((d) => ops.addSavingsMove(d, s)),
      updateSavingsMove: (s) => setData((d) => ops.updateSavingsMove(d, s)),
      deleteSavingsMove: (id) => setData((d) => ops.deleteSavingsMove(d, id)),
      addGoal: (g) => setData((d) => ops.addGoal(d, g)),
      updateGoal: (g) => setData((d) => ops.updateGoal(d, g)),
      deleteGoal: (id) => setData((d) => ops.deleteGoal(d, id)),
      setBalance: (amount) => setData((d) => ops.setBalance(d, amount)),
      updateSettings: (p) => setData((d) => ops.updateSettings(d, p)),
      replaceData: (nd) => setData((d) => ops.replaceAll(d, sanitize(nd) ?? emptyData())),
    }),
    [data, storageError],
  );

  return (
    <CloudCtx.Provider value={cloud}>
      <Ctx.Provider value={value}>{children}</Ctx.Provider>
    </CloudCtx.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

export function useCloud(): Cloud {
  const c = useContext(CloudCtx);
  if (!c) throw new Error('useCloud must be used inside StoreProvider');
  return c;
}
