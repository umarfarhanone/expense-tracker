import type { ReactNode } from 'react';
import { iconFor, tagFor } from '../lib/categories';
import type { Kind } from '../lib/types';

export function CategoryIcon({ kind, category, size = 'md' }: { kind: Kind; category: string; size?: 'sm' | 'md' }) {
  const Glyph = iconFor(kind, category);
  return (
    <span className={`cat-icon ${kind} ${size}`} aria-hidden="true">
      {Glyph ? <Glyph size={size === 'sm' ? 15 : 18} /> : tagFor(category)}
    </span>
  );
}

export function Card({ title, aside, children, className = '' }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || aside) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {aside && <div className="card-aside">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  sub,
  icon,
  tone,
  meter,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: 'pos' | 'neg';
  /** Optional progress: a share from 0 to 1 and what it means. */
  meter?: { value: number; label: string };
}) {
  const pct = meter ? Math.round(Math.max(0, Math.min(1, meter.value)) * 100) : 0;
  return (
    <div className="stat">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && <span className={`stat-icon ${tone ?? ''}`}>{icon}</span>}
      </div>
      <div className={`stat-value ${tone ?? ''}`}>{value}</div>
      {meter && (
        <div className="stat-meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={meter.label}>
          <span className="progress"><span style={{ width: `${pct}%` }} /></span>
          <span className="stat-meter-label">{meter.label}</span>
        </div>
      )}
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}
