import {X} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {AccountRecord, TransferFundsInput} from '../types/fincore';
import {formatCurrency} from '../utils/currency';

interface TransferModalProps {
  open: boolean;
  accounts: AccountRecord[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (input: TransferFundsInput) => Promise<void>;
}

export function TransferModal({
  open,
  accounts,
  submitting,
  onClose,
  onSubmit,
}: TransferModalProps) {
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [amount, setAmount] = useState('5000');
  const [memo, setMemo] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && accounts.length >= 2) {
      setFromAccountId(accounts[0].id);
      setToAccountId(accounts[1].id);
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
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a transfer amount greater than zero.');
      return;
    }
    if (fromAccountId === toAccountId) {
      setError('Source and destination accounts must be different.');
      return;
    }

    try {
      await onSubmit({
        fromAccountId,
        toAccountId,
        amount: numericAmount,
        memo,
      });
      setMemo('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete transfer.',
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2
            id="transfer-modal-title"
            className="font-display text-base font-semibold text-slate-900"
          >
            Internal Account Transfer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="from-account"
              className="block text-xs font-medium text-slate-700"
            >
              From Account
            </label>
            <select
              id="from-account"
              value={fromAccountId}
              onChange={(e) => setFromAccountId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatCurrency(acc.balance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="to-account"
              className="block text-xs font-medium text-slate-700"
            >
              To Account
            </label>
            <select
              id="to-account"
              value={toAccountId}
              onChange={(e) => setToAccountId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatCurrency(acc.balance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="transfer-amount"
              className="block text-xs font-medium text-slate-700"
            >
              Amount (USD)
            </label>
            <input
              id="transfer-amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="transfer-memo"
              className="block text-xs font-medium text-slate-700"
            >
              Memo (Optional)
            </label>
            <input
              id="transfer-memo"
              type="text"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="e.g. Q4 Treasury Sweep"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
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
              {submitting ? 'Executing...' : 'Execute Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
