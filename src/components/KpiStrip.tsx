import type {FineCoreOverview} from '../types/fincore';
import {formatCurrency} from '../utils/currency';

interface KpiStripProps {
  summary: FineCoreOverview['summary'] | null;
  accountCount: number;
  loading: boolean;
}

export function KpiStrip({summary, accountCount, loading}: KpiStripProps) {
  if (loading || !summary) {
    return (
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {Array.from({length: 4}).map((_, idx) => (
          <div key={idx} className="p-5 space-y-2.5">
            <div className="h-3.5 w-24 animate-pulse rounded bg-slate-100" />
            <div className="h-7 w-36 animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </section>
    );
  }

  const cards = [
    {
      label: 'Simulated Liquidity',
      value: formatCurrency(summary.totalLiquidity),
      subtext: `Across ${accountCount} authorized wallets`,
      tone: 'text-slate-900',
    },
    {
      label: 'Double-Entry Invariant',
      value: summary.ledgerBalanced ? 'Balanced' : 'Imbalanced',
      subtext: `Debits ${formatCurrency(summary.ledgerDebitsCents / 100)} · Credits ${formatCurrency(summary.ledgerCreditsCents / 100)}`,
      tone: summary.ledgerBalanced ? 'text-emerald-700' : 'text-rose-700',
    },
    {
      label: 'Net Monthly Cashflow',
      value: `${summary.netCashflow >= 0 ? '+' : ''}${formatCurrency(summary.netCashflow)}`,
      subtext: `Inflow ${formatCurrency(summary.monthlyInflow)} · Outflow ${formatCurrency(summary.monthlyOutflow)}`,
      tone: summary.netCashflow >= 0 ? 'text-emerald-700' : 'text-rose-700',
    },
    {
      label: 'Operations Queue',
      value: `${summary.openDisputes} Disputes · ${summary.openRiskAlerts} Alerts`,
      subtext: 'Active items requiring analyst review',
      tone:
        summary.openDisputes > 0 || summary.openRiskAlerts > 0
          ? 'text-amber-700'
          : 'text-slate-900',
    },
  ];

  return (
    <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
      {cards.map((card) => (
        <div key={card.label} className="p-5">
          <div className="text-xs font-medium text-slate-500">{card.label}</div>
          <div
            className={`mt-2 font-mono text-xl font-semibold tracking-tight tabular-nums ${card.tone}`}
          >
            {card.value}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {card.subtext}
          </div>
        </div>
      ))}
    </section>
  );
}
