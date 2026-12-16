import {X} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {AccountRecord, CreateTransactionInput} from '../types/fincore';

interface TransactionModalProps {
  open: boolean;
  accounts: AccountRecord[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (input: CreateTransactionInput) => Promise<void>;
}

const CATEGORIES = [
  'Revenue',
  'Payroll',
  'Infrastructure',
  'Software',
  'Operations',
];

export function TransactionModal({
  open,
  accounts,
  submitting,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [counterparty, setCounterparty] = useState('');
  const [category, setCategory] = useState('Operations');
  const [accountId, setAccountId] = useState('');
  const [type, setType] = useState<'credit' | 'debit'>('debit');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && accounts.length > 0) {
      setAccountId(accounts[0].id);
      setError(null);
    }
  }, [open, accounts]);

  if (!open) {
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const numericAmount = Number(amount);
    if (!counterparty.trim()) {
      setError('Counterparty name is required.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }

    try {
      await onSubmit({
        counterparty,
        category,
        accountId,
        type,
        amount: numericAmount,
      });
      setCounterparty('');
      setAmount('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to record ledger entry.',
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2
            id="tx-modal-title"
            className="font-display text-base font-semibold text-slate-900"
          >
            Record Ledger Entry
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setType('debit')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                type === 'debit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Expense (Debit)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('credit');
                setCategory('Revenue');
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                type === 'credit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Income (Credit)
            </button>
          </div>

          <div>
            <label
              htmlFor="tx-counterparty"
              className="block text-xs font-medium text-slate-700"
            >
              Counterparty
            </label>
            <input
              id="tx-counterparty"
              type="text"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder="e.g. AWS Cloud Billing"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-category"
                className="block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-amount"
                className="block text-xs font-medium text-slate-700"
              >
                Amount (USD)
              </label>
              <input
                id="tx-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-account"
              className="block text-xs font-medium text-slate-700"
            >
              Account
            </label>
            <select
              id="tx-account"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
