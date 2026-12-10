import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CategoryIcon } from './ui';
import type { CategoryTotal, ForecastPoint, MonthTotal } from '../lib/finance';
import { fmt, fmtCompact } from '../lib/money';

interface TipItem {
  name?: unknown;
  value?: unknown;
  color?: string;
  dataKey?: unknown;
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: readonly TipItem[]; label?: unknown }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{String(label)}</div>
      {payload.map((p) => (
        <div className="chart-tip-row" key={String(p.dataKey)}>
          {payload.length > 1 && <span className="swatch" style={{ background: p.color }} />}
          <span className="chart-tip-name">{String(p.name)}</span>
          <span className="chart-tip-value">{fmt(Number(p.value))}</span>
        </div>
      ))}
    </div>
  );
}

const axisTick = { fill: 'var(--ink-3)', fontSize: 12 };

/** Projected balance at each month end: one series, so no legend; the card title names it. */
export function ForecastChart({ data }: { data: ForecastPoint[] }) {
  return (
    <div className="chart" role="img" aria-label={`Balance forecast: ${data.map((d) => `${d.label} ${fmt(d.balance)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="fc-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--axis)' }} tickMargin={8} interval="preserveStartEnd" />
          <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={fmtCompact} width={72} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--axis)', strokeWidth: 1, strokeDasharray: '3 3' }} />
          <Area type="monotone" dataKey="balance" name="Balance" stroke="var(--series-1)" strokeWidth={2} fill="url(#fc-fill)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)', fill: 'var(--series-1)' }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Income vs expenses per month: two series, legend above, tooltip per month. */
export function MonthlyBars({ data, height = 280 }: { data: MonthTotal[]; height?: number }) {
  return (
    <div className="chart">
      <div className="legend" aria-hidden="true">
        <span><i className="swatch" style={{ background: 'var(--series-1)' }} /> Income</span>
        <span><i className="swatch" style={{ background: 'var(--series-2)' }} /> Expenses</span>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--axis)' }} tickMargin={8} />
          <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={fmtCompact} width={72} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
          <Bar dataKey="income" name="Income" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          <Bar dataKey="expense" name="Expenses" fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** What was saved each month (income − expenses): one series, so no legend; the card title names it. */
export function SavingsBars({ data, height = 260 }: { data: MonthTotal[]; height?: number }) {
  return (
    <div className="chart" role="img" aria-label={`Saved per month: ${data.map((d) => `${d.label} ${fmt(d.net)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--axis)' }} tickMargin={8} />
          <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={fmtCompact} width={72} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
          <Bar dataKey="net" name="Saved" fill="var(--series-1)" radius={[4, 4, 4, 4]} maxBarSize={32} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Spending by category as a ranked bar list: values are printed, so every bar is labelled. */
export function CategoryBars({ data, limit = 6 }: { data: CategoryTotal[]; limit?: number }) {
  let rows = data;
  if (data.length > limit) {
    const rest = data.slice(limit - 1);
    rows = [
      ...data.slice(0, limit - 1),
      { category: 'Everything else', amount: rest.reduce((a, b) => a + b.amount, 0), share: rest.reduce((a, b) => a + b.share, 0) },
    ];
  }
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <ul className="cat-bars">
      {rows.map((r) => (
        <li key={r.category} title={`${r.category}: ${fmt(r.amount)} (${Math.round(r.share * 100)}%)`}>
          <CategoryIcon kind="expense" category={r.category} size="sm" />
          <div className="cat-bars-main">
            <div className="cat-bars-text">
              <span>{r.category}</span>
              <span className="num">
                {fmt(r.amount)} <span className="muted">· {Math.round(r.share * 100)}%</span>
              </span>
            </div>
            <div className="cat-bars-track">
              <div className="cat-bars-fill" style={{ width: `${(r.amount / max) * 100}%` }} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
