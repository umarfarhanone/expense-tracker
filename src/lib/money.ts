const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Rs 25,000 (and −Rs 2,000 for negatives). */
export function fmt(n: number): string {
  const v = Math.round(n);
  return `${v < 0 ? '−' : ''}Rs ${nf.format(Math.abs(v))}`;
}

/** +Rs 25,000 / −Rs 2,000 by direction. */
export function fmtFlow(n: number, kind: 'income' | 'expense'): string {
  return `${kind === 'income' ? '+' : '−'}Rs ${nf.format(Math.abs(Math.round(n)))}`;
}

/** Short axis labels: Rs 350k, Rs 1.2M. */
export function fmtCompact(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (a >= 1_000_000) return `${sign}Rs ${(a / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)}M`;
  if (a >= 1_000) return `${sign}Rs ${Math.round(a / 1_000)}k`;
  return `${sign}Rs ${Math.round(a)}`;
}
