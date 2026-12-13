import { Link } from 'react-router-dom';
import { useRef, useState, type FormEvent } from 'react';
import { Bell, BellOff, Cloud, Download, LogOut, Monitor, Moon, RefreshCw, RotateCcw, Smartphone, Sun, Upload } from '../components/icons';
import { Card } from '../components/ui';
import { useUI } from '../components/uiContext';
import { todayISO } from '../lib/dates';
import { fmt } from '../lib/money';
import { useInstall } from '../lib/pwa';
import { enableAlerts, usePermission } from '../lib/reminders';
import { sampleData } from '../lib/sample';
import { sanitize } from '../lib/sanitize';
import { emptyData, useCloud, useStore } from '../lib/store';
import type { ThemePref } from '../lib/types';

function ago(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 10) return 'just now';
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} minute${m === 1 ? '' : 's'} ago` : `at ${new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function CloudCard() {
  const cloud = useCloud();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  if (!cloud.configured) {
    return (
      <Card title="Cloud sync">
        <p className="muted small">Cloud sync isn&rsquo;t set up in this copy of the app, so your data stays in this browser.</p>
      </Card>
    );
  }

  if (cloud.email) {
    const statusText = {
      off: 'Starting…',
      syncing: 'Syncing…',
      synced: cloud.lastSynced ? `Synced ${ago(cloud.lastSynced)}` : 'Synced',
      offline: 'Offline. Changes are saved here and will sync when you reconnect.',
      error: `Couldn't sync: ${cloud.error ?? 'unknown error'}. Will retry automatically.`,
    }[cloud.status];
    return (
      <Card title="Cloud sync">
        <div className="setting-row">
          <div>
            <strong className="with-icon"><Cloud size={16} /> {cloud.email}</strong>
            <p className={`small ${cloud.status === 'error' ? 'neg' : 'muted'}`}>{statusText}</p>
          </div>
          <div className="card-aside-row">
            <button type="button" className="btn" onClick={cloud.syncNow} disabled={cloud.status === 'syncing'}><RefreshCw size={16} /> Sync now</button>
            <button type="button" className="btn btn-danger-ghost" onClick={() => confirm('Sign out on this device? Your data is saved in your account and will come back when you sign in again.') && cloud.signOut()}><LogOut size={16} /> Sign out</button>
          </div>
        </div>
        <p className="muted small">Sign in with the same account on your phone and laptop: changes appear on both within seconds.</p>
      </Card>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ text: 'Enter a valid email address.', error: true });
    if (password.length < 8) return setMsg({ text: 'Use a password of at least 8 characters.', error: true });
    setBusy(true);
    setMsg(null);
    const err = mode === 'in' ? await cloud.signIn(email.trim(), password) : await cloud.signUp(email.trim(), password);
    setBusy(false);
    if (err === 'CHECK_EMAIL') setMsg({ text: 'Almost done: open the confirmation email we just sent, then come back and sign in.' });
    else if (err) setMsg({ text: err, error: true });
    else setPassword('');
  };

  return (
    <Card title="Cloud sync">
      <p className="muted small data-note">Sign in to back up your data and use it on your phone and laptop. Anything already on this device is kept and merged in.</p>
      <form className="form auth-form" onSubmit={submit}>
        <div className="seg" role="radiogroup" aria-label="Account">
          <button type="button" role="radio" aria-checked={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => setMode('in')}>Sign in</button>
          <button type="button" role="radio" aria-checked={mode === 'up'} className={mode === 'up' ? 'on' : ''} onClick={() => setMode('up')}>Create account</button>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="auth-pass">Password</label>
            <input id="auth-pass" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
        {msg && <p className={msg.error ? 'form-error' : 'form-msg'} role="status">{msg.text}</p>}
      </form>
    </Card>
  );
}

function InstallCard() {
  const { canInstall, installed, install } = useInstall();
  if (installed) return null;
  return (
    <Card title="Install on your phone">
      <div className="setting-row">
        <div>
          <strong className="with-icon"><Smartphone size={16} /> Use it like an app</strong>
          <p className="muted small">
            {canInstall ? 'Adds an icon to your home screen. Opens full screen and works offline.' : 'On Android: open this page in Chrome, tap ⋮ then "Add to Home screen" or "Install app".'}
          </p>
        </div>
        {canInstall && <button type="button" className="btn btn-primary" onClick={install}>Install app</button>}
      </div>
      <div className="setting-row">
        <div>
          <strong className="with-icon"><Download size={16} /> Android app (APK)</strong>
          <p className="muted small">Download and open it on your phone, then allow &ldquo;Install unknown apps&rdquo; for Chrome if Android asks.</p>
        </div>
        <a className="btn" href={`${import.meta.env.BASE_URL}expense-tracker.apk`} download="Expense Tracker.apk">Download APK</a>
      </div>
    </Card>
  );
}

function RemindersCard() {
  const { data, updateSettings } = useStore();
  const [perm, setPerm] = usePermission();
  const days = data.settings.remindDaysBefore;
  return (
    <Card title="Reminders">
      <div className="setting-row">
        <div>
          <strong>Remind me before payments are due</strong>
          <p className="muted small">Shows on the dashboard and in phone alerts.</p>
        </div>
        <select className="setting-select" value={days} onChange={(e) => updateSettings({ remindDaysBefore: Number(e.target.value) })} aria-label="Days before">
          {[0, 1, 2, 3, 5, 7, 14].map((d) => <option key={d} value={d}>{d === 0 ? 'On the day' : `${d} day${d === 1 ? '' : 's'} before`}</option>)}
        </select>
      </div>
      <div className="setting-row">
        <div>
          <strong className="with-icon">{perm === 'granted' ? <Bell size={16} /> : <BellOff size={16} />} Phone alerts</strong>
          <p className="muted small">
            {perm === 'granted' && 'On. You get one alert a day for anything due, when you open the app (and in the background on Android when the app is installed).'}
            {perm === 'default' && 'Get a notification on this device when something is due.'}
            {perm === 'denied' && 'Blocked in your browser settings. Allow notifications for this site to turn them on.'}
            {perm === 'unsupported' && 'This browser does not support notifications.'}
          </p>
        </div>
        {perm === 'default' && <button type="button" className="btn btn-primary" onClick={async () => setPerm(await enableAlerts())}>Turn on</button>}
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  const { data, balance, updateSettings, replaceData } = useStore();
  const cloud = useCloud();
  const ui = useUI();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');

  const keepPrefs = (d: typeof data) => ({ ...d, settings: { ...d.settings, theme: data.settings.theme, userName: data.settings.userName } });

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `expense-tracker-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('Backup downloaded.');
  };

  const importData = async (file: File) => {
    try {
      const d = sanitize(JSON.parse(await file.text()));
      if (!d) throw new Error('bad');
      if (!confirm('Replace all current data with this backup?')) return;
      replaceData(d);
      setMsg(`Restored ${d.transactions.length} transactions and ${d.recurring.length} scheduled items.`);
    } catch {
      setMsg('That file is not an Expense Tracker backup.');
    }
  };

  const themes: { value: ThemePref; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="page settings">
      <CloudCard />
      <InstallCard />
      <RemindersCard />
      <Card title="Profile">
        <div className="setting-row">
          <div>
            <strong>Your name</strong>
            <p className="muted small">Used for the greeting on the dashboard.</p>
          </div>
          <input className="setting-input" placeholder="Your name" value={data.settings.userName} onChange={(e) => updateSettings({ userName: e.target.value })} aria-label="Your name" />
        </div>
        <div className="setting-row">
          <div>
            <strong>Current balance</strong>
            <p className="muted small">{fmt(balance)} · match it to your bank account whenever they drift apart.</p>
          </div>
          <button type="button" className="btn" onClick={ui.openBalance}>Update balance</button>
        </div>
        <div className="setting-row">
          <div>
            <strong>Currency</strong>
            <p className="muted small">All amounts are shown in Pakistani Rupees.</p>
          </div>
          <span className="chip neutral">PKR · Rs</span>
        </div>
      </Card>

      <Card title="Appearance">
        <div className="theme-picker" role="radiogroup" aria-label="Theme">
          {themes.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" role="radio" aria-checked={data.settings.theme === value} className={`theme-opt ${data.settings.theme === value ? 'on' : ''}`} onClick={() => updateSettings({ theme: value })}>
              <span className={`theme-swatch ${value}`} aria-hidden="true" />
              <span><Icon size={15} /> {label}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Your data">
        <p className="muted small data-note">
          {cloud.email ? 'Your data is saved on this device and synced to your account.' : 'Your data is saved in this browser. Sign in above to keep it safe in the cloud and use it on all your devices.'} A backup file is an extra copy you control.
        </p>
        <div className="setting-row">
          <div><strong>Download backup</strong><p className="muted small">{data.transactions.length} transactions · {data.recurring.length} scheduled items</p></div>
          <button type="button" className="btn" onClick={exportData}><Download size={16} /> Download</button>
        </div>
        <div className="setting-row">
          <div><strong>Restore from backup</strong><p className="muted small">Replaces everything with the contents of a backup file.</p></div>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}><Upload size={16} /> Restore</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f); e.target.value = ''; }} />
        </div>
        <div className="setting-row">
          <div><strong>Load sample data</strong><p className="muted small">Six months of example data, to explore the app.</p></div>
          <button type="button" className="btn" onClick={() => { if (confirm('Replace your current data with sample data?')) { replaceData(keepPrefs(sampleData())); setMsg('Sample data loaded.'); } }}>Load sample data</button>
        </div>
        <div className="setting-row">
          <div><strong>Erase all data</strong><p className="muted small">Deletes every transaction, income source and bill. This cannot be undone.</p></div>
          <button type="button" className="btn btn-danger-ghost" onClick={() => { if (confirm('Erase all data? This cannot be undone. Download a backup first if you might need it.')) { replaceData(keepPrefs(emptyData())); setMsg('All data erased.'); } }}><RotateCcw size={16} /> Erase</button>
        </div>
        {msg && <p className="form-msg" role="status">{msg}</p>}
      </Card>
      <p className="settings-legal muted small">
        <Link to="/terms">Terms of use</Link> · <Link to="/privacy">Privacy policy</Link>
      </p>
    </div>
  );
}
