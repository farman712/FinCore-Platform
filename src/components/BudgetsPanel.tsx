import {useState} from 'react';
import type {BudgetRecord} from '../types/fincore';
import {formatCurrency} from '../utils/currency';

interface BudgetsPanelProps {
  budgets: BudgetRecord[];
  loading: boolean;
  submitting: boolean;
  onUpdateLimit: (budgetId: string, monthlyLimit: number) => Promise<void>;
}

export function BudgetsPanel({
  budgets,
  loading,
  submitting,
  onUpdateLimit,
}: BudgetsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftLimit, setDraftLimit] = useState<string>('');

  function startEdit(budget: BudgetRecord) {
    setEditingId(budget.id);
    setDraftLimit(String(budget.monthlyLimit));
  }

  async function saveEdit(budgetId: string) {
    const parsed = Number(draftLimit);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    await onUpdateLimit(budgetId, parsed);
    setEditingId(null);
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Monthly Expense Budgets
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Departmental spending ceilings tracked automatically from ledger debits
        </p>
      </div>

      {loading ? (
        <div className="space-y-4 p-6">
          {Array.from({length: 4}).map((_, idx) => (
            <div key={idx} className="h-12 animate-pulse rounded bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {budgets.map((budget) => {
            const pct = Math.min(
              100,
              Math.round((budget.spent / Math.max(1, budget.monthlyLimit)) * 100),
            );
            const isWarning = pct >= 80;
            const isOver = budget.spent > budget.monthlyLimit;
            const isEditing = editingId === budget.id;

            return (
              <div key={budget.id} className="px-6 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {budget.category}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {formatCurrency(budget.spent)} spent of{' '}
                      {formatCurrency(budget.monthlyLimit)} · {pct}% utilized
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        step="100"
                        value={draftLimit}
                        onChange={(e) => setDraftLimit(e.target.value)}
                        className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void saveEdit(budget.id)}
                        className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(budget)}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Adjust Limit
                    </button>
                  )}
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isOver
                        ? 'bg-rose-600'
                        : isWarning
                          ? 'bg-amber-500'
                          : 'bg-blue-600'
                    }`}
                    style={{width: `${pct}%`}}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
