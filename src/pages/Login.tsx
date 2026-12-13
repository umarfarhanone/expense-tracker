import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, LockKeyhole, Wallet } from '../components/icons';
import { Link } from 'react-router-dom';
import { useCloud } from '../lib/store';

type Mode = 'in' | 'up' | 'forgot' | 'newpass';

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/** Full-screen sign-in. Shown before the app whenever cloud sync is set up and nobody is signed in. */
export default function Login({ setNewPassword = false }: { setNewPassword?: boolean }) {
  const cloud = useCloud();
  const [mode, setMode] = useState<Mode>(setNewPassword ? 'newpass' : 'in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const switchTo = (m: Mode) => {
    setMode(m);
    setMsg(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (mode === 'up' && !name.trim()) return setMsg({ text: 'Enter your name.', error: true });
    if (mode !== 'newpass' && !EMAIL_RE.test(email.trim())) return setMsg({ text: 'Enter a valid email address.', error: true });
    if (mode !== 'forgot' && password.length < 8) return setMsg({ text: 'Use a password of at least 8 characters.', error: true });
    if ((mode === 'up' || mode === 'newpass') && password !== confirmPass) return setMsg({ text: "The two passwords don't match.", error: true });
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const err = await cloud.resetPassword(email.trim());
        setMsg(err ? { text: err, error: true } : { text: 'Check your email for a link to set a new password.' });
      } else if (mode === 'newpass') {
        const err = await cloud.updatePassword(password);
        setMsg(err ? { text: err, error: true } : { text: 'Password changed.' });
      } else {
        const err = mode === 'in' ? await cloud.signIn(email.trim(), password) : await cloud.signUp(email.trim(), password, name.trim());
        if (err === 'CHECK_EMAIL') {
          setMsg({ text: `Account created. We sent a confirmation link to ${email.trim()}: open it (check spam too), then sign in here.` });
          setMode('in');
          setPassword('');
          setConfirmPass('');
        }
        else if (err) setMsg({ text: friendly(err), error: true });
      }
    } catch {
      setMsg({ text: navigator.onLine ? 'Something went wrong. Try again.' : 'You are offline. Connect to the internet to sign in.', error: true });
    } finally {
      setBusy(false);
    }
  };

  const title = { in: 'Welcome back', up: 'Create your account', forgot: 'Reset your password', newpass: 'Choose a new password' }[mode];
  const sub = {
    in: 'Sign in to see your money on any device.',
    up: 'New here? Sign up once, then use the same email and password on your phone and laptop.',
    forgot: "Enter your email and we'll send you a reset link.",
    newpass: 'Enter a new password for your account.',
  }[mode];
  const action = { in: 'Sign in', up: 'Create account', forgot: 'Send reset link', newpass: 'Save password' }[mode];

  return (
    <div className="login">
      <figure className="login-demo" aria-label="A real screenshot of the dashboard with sample data">
        <img src={`${import.meta.env.BASE_URL}demo-dashboard.jpg`} alt="The Expense Tracker dashboard: current balance, this month's figures, payments that need attention and where your balance will end up." width={800} height={506} />
        <figcaption>The dashboard, shown with sample data. Balance, what&rsquo;s due, and where you&rsquo;ll end up, on one page.</figcaption>
      </figure>
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            <Wallet size={20} strokeWidth={2.2} />
          </span>
          <span className="brand-name">Expense Tracker</span>
        </div>

        <h1>{title}</h1>
        <p className="muted">{sub}</p>

        {(mode === 'in' || mode === 'up') && (
          <div className="seg login-seg" role="tablist" aria-label="Account">
            <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => switchTo('in')}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === 'up'} className={mode === 'up' ? 'on' : ''} onClick={() => switchTo('up')}>Create account</button>
          </div>
        )}

        <form className="form" onSubmit={submit} noValidate>
          {mode === 'up' && (
            <div className="field">
              <label htmlFor="login-name">Your name</label>
              <input id="login-name" type="text" autoComplete="name" autoCapitalize="words" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          {mode !== 'newpass' && (
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input id="login-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}
          {mode !== 'forgot' && (
            <div className="field">
              <label htmlFor="login-pass">{mode === 'newpass' ? 'New password' : 'Password'}</label>
              <div className="pass-wrap">
                <input
                  id="login-pass"
                  type={show ? 'text' : 'password'}
                  autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button type="button" className="pass-toggle" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {mode !== 'in' && <span className="hint">At least 8 characters.</span>}
            </div>
          )}
          {(mode === 'up' || mode === 'newpass') && (
            <div className="field">
              <label htmlFor="login-pass2">Confirm password</label>
              <input id="login-pass2" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} />
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Please wait…' : action}
          </button>
          {msg && <p className={msg.error ? 'form-error' : 'form-msg'} role="status">{msg.text}</p>}
        </form>

        <div className="login-links">
          {mode === 'in' && <button type="button" className="link" onClick={() => switchTo('forgot')}>Forgot password?</button>}
          {mode === 'forgot' && <button type="button" className="link" onClick={() => switchTo('in')}>Back to sign in</button>}
        </div>

        <p className="login-foot muted small">
          <LockKeyhole size={13} /> Only you can see your data. It is stored in your private account.
        </p>
        <p className="login-legal muted small">
          {mode === 'up' ? 'By creating an account you agree to the ' : ''}
          <Link to="/terms">{mode === 'up' ? 'Terms' : 'Terms of use'}</Link>
          {mode === 'up' ? ' and ' : ' · '}
          <Link to="/privacy">{mode === 'up' ? 'Privacy policy' : 'Privacy policy'}</Link>
          {mode === 'up' ? '.' : ''}
        </p>
      </div>
    </div>
  );
}

function friendly(err: string): string {
  if (/invalid login credentials/i.test(err)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(err)) return 'Confirm your email first: open the link we sent you.';
  if (/already registered|already exists/i.test(err)) return 'An account with this email already exists. Sign in instead.';
  if (/rate limit/i.test(err)) return 'Too many attempts. Wait a minute and try again.';
  if (/failed to fetch|network/i.test(err)) return 'Could not reach the server. Check your internet connection.';
  return err;
}
