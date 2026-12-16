import {useMemo, useState} from 'react';
import type {MonthlyCashflowPoint} from '../types/fincore';
import {formatCompactCurrency, formatCurrency} from '../utils/currency';

interface CashflowChartProps {
  history: MonthlyCashflowPoint[];
  loading: boolean;
}

export function CashflowChart({history, loading}: CashflowChartProps) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const maxAmount = useMemo(() => {
    const highest = history.reduce(
      (max, item) => Math.max(max, item.inflow, item.outflow),
      10000,
    );
    return Math.ceil(highest / 20000) * 20000;
  }, [history]);

  const activePoint = useMemo(() => {
    if (history.length === 0) return null;
    return history.find((p) => p.month === hoveredMonth) || history[history.length - 1];
  }, [history, hoveredMonth]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Six-Month Cashflow
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Monthly inflow compared against operating expenses
          </p>
        </div>

        {activePoint && !loading && (
          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <span className="font-medium text-slate-900">{activePoint.month} 2026</span>
            <span className="text-slate-500">·</span>
            <span className="text-blue-700 font-mono">
              Inflow {formatCurrency(activePoint.inflow)}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-700 font-mono">
              Outflow {formatCurrency(activePoint.outflow)}
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="mt-6 h-56 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <div className="mt-6">
          <div className="grid h-56 grid-cols-6 items-end gap-3 border-b border-slate-200 pb-3 sm:gap-6">
            {history.map((point) => {
              const inflowHeight = Math.max(
                6,
                Math.round((point.inflow / maxAmount) * 100),
              );
              const outflowHeight = Math.max(
                6,
                Math.round((point.outflow / maxAmount) * 100),
              );
              const isHighlighted = activePoint?.month === point.month;

              return (
                <button
                  key={point.month}
                  type="button"
                  onMouseEnter={() => setHoveredMonth(point.month)}
                  onFocus={() => setHoveredMonth(point.month)}
                  className="group flex h-full flex-col justify-end text-left focus-visible:outline-none"
                >
                  <div className="flex h-full items-end justify-center gap-1.5 sm:gap-2">
                    <div
                      className={`w-4 rounded-t transition-opacity duration-150 sm:w-6 ${
                        isHighlighted ? 'bg-blue-600' : 'bg-blue-500/85 group-hover:bg-blue-600'
                      }`}
                      style={{height: `${inflowHeight}%`}}
                      title={`${point.month} Inflow: ${formatCurrency(point.inflow)}`}
                    />
                    <div
                      className={`w-4 rounded-t transition-opacity duration-150 sm:w-6 ${
                        isHighlighted ? 'bg-slate-700' : 'bg-slate-300 group-hover:bg-slate-500'
                      }`}
                      style={{height: `${outflowHeight}%`}}
                      title={`${point.month} Outflow: ${formatCurrency(point.outflow)}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-6 gap-3 text-center sm:gap-6">
            {history.map((point) => (
              <div key={point.month} className="space-y-0.5">
                <div className="text-xs font-medium text-slate-700">{point.month}</div>
                <div className="hidden font-mono text-[11px] text-slate-400 tabular-nums sm:block">
                  {formatCompactCurrency(point.inflow - point.outflow)}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" aria-hidden="true" />
              Inflow
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" aria-hidden="true" />
              Outflow
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
