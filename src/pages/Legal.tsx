import { Link } from 'react-router-dom';
import { Wallet } from '../components/icons';

const UPDATED = '13 December 2026';
const CONTACT = 'https://github.com/umarfarhanone/expense-tracker/issues';

function Privacy() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="legal-meta">Last updated {UPDATED}</p>
      <p>Expense Tracker is a personal money tracker at expensetracker.umarfarhan.site and in its Android app. This page explains what it stores and who can see it.</p>

      <h2>What is stored</h2>
      <ul>
        <li><strong>Your account:</strong> your email address, your name if you give one, and your password in hashed form (we never see the password itself).</li>
        <li><strong>Your money records:</strong> the balance, transactions, bills, income, payments owed, savings and settings you enter.</li>
        <li><strong>On your device:</strong> a copy of the same records in your browser&rsquo;s local storage, so the app works offline.</li>
      </ul>

      <h2>Who can see it</h2>
      <p>Only you. Records are stored in a private table where database rules allow each signed-in account to read and change only its own row. Nothing is sold, shared with advertisers or used to show ads.</p>

      <h2>Services used</h2>
      <ul>
        <li><strong>Supabase</strong> stores your account and records and sends account emails (confirmation and password reset).</li>
        <li><strong>Vercel</strong> serves the website files. Like any web host, it may keep standard request logs such as IP addresses.</li>
      </ul>
      <p>The app has no analytics, tracking pixels or third-party cookies.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Download a full copy of your records any time from Settings &rarr; Your data.</li>
        <li>Erase all your records from Settings &rarr; Your data. This also clears them from your account.</li>
        <li>Signing out removes the copy on that device; your records stay in your account.</li>
        <li>To delete your account and everything in it, open a request using the contact link below.</li>
      </ul>

      <h2>Notifications</h2>
      <p>Payment reminders are shown by your own browser or phone. They are only turned on if you allow them, and you can turn them off in Settings.</p>

      <h2>Contact</h2>
      <p>Questions or deletion requests: <a href={CONTACT} target="_blank" rel="noreferrer">open an issue on the project page</a>.</p>
    </>
  );
}

function Terms() {
  return (
    <>
      <h1>Terms of use</h1>
      <p className="legal-meta">Last updated {UPDATED}</p>
      <p>By creating an account or using Expense Tracker you agree to these terms.</p>

      <h2>What the app is</h2>
      <p>A free tool to record and plan your own money. It is a calculator for your notes, not a bank, not a payment service and not financial advice. It never moves money: marking something &ldquo;Paid&rdquo; only updates your records.</p>

      <h2>Your account</h2>
      <ul>
        <li>Use a real email address you can access, and keep your password private.</li>
        <li>You are responsible for what is done with your account.</li>
        <li>One person per account. Don&rsquo;t use the app to store anyone else&rsquo;s data without their permission.</li>
      </ul>

      <h2>Your data</h2>
      <p>What you enter stays yours. We store it only to show it back to you and sync it between your devices, as described in the <Link to="/privacy">privacy policy</Link>. Keep your own backup of anything important: the app can be changed, paused or ended.</p>

      <h2>Acceptable use</h2>
      <p>Don&rsquo;t try to access other accounts, overload or break the service, or use it for anything unlawful. Accounts that do may be closed.</p>

      <h2>No warranty</h2>
      <p>The app is provided as it is, without guarantees that it is error-free or always available. Totals and forecasts are only as accurate as the entries behind them, so check important numbers yourself. To the extent the law allows, we are not liable for losses from using or relying on it.</p>

      <h2>Changes</h2>
      <p>These terms may be updated. The date at the top shows the latest version, and continuing to use the app means you accept it.</p>

      <h2>Contact</h2>
      <p><a href={CONTACT} target="_blank" rel="noreferrer">Open an issue on the project page</a>.</p>
    </>
  );
}

/** Terms and privacy: readable before signing in, from the login screen and from Settings. */
export default function Legal({ doc }: { doc: 'terms' | 'privacy' }) {
  return (
    <div className="legal">
      <header className="legal-bar">
        <Link to="/" className="legal-brand">
          <span className="brand-mark" aria-hidden="true"><Wallet size={18} /></span>
          <span className="brand-name">Expense Tracker</span>
        </Link>
        <nav className="legal-nav" aria-label="Legal">
          <Link to="/terms" className={doc === 'terms' ? 'on' : ''}>Terms</Link>
          <Link to="/privacy" className={doc === 'privacy' ? 'on' : ''}>Privacy</Link>
        </nav>
      </header>
      <article className="legal-doc">{doc === 'terms' ? <Terms /> : <Privacy />}</article>
      <footer className="legal-foot">
        <Link to="/" className="btn">Back to the app</Link>
      </footer>
    </div>
  );
}
