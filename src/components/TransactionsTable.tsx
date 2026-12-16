import {Download, Flag, Plus, Search} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {TransactionRecord, TransactionType} from '../types/fincore';
import {exportTransactionsCsv, formatSignedAmount} from '../utils/currency';

interface TransactionsTableProps {
  transactions: TransactionRecord[];
  loading: boolean;
  onOpenNewTransaction: () => void;
  onRaiseDispute?: (transactionId: string, reason: string) => Promise<void>;
  limit?: number;
}

type TypeFilter = 'all' | TransactionType;

const FILTER_OPTIONS: Array<{id: TypeFilter; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'credit', label: 'Credits'},
  {id: 'debit', label: 'Debits'},
  {id: 'transfer', label: 'Transfers'},
  {id: 'refund', label: 'Refunds'},
];

export function TransactionsTable({
  transactions,
  loading,
  onOpenNewTransaction,
  onRaiseDispute,
  limit,
}: TransactionsTableProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [disputeTxId, setDisputeTxId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        tx.counterparty.toLowerCase().includes(query) ||
        tx.category.toLowerCase().includes(query) ||
        tx.accountName.toLowerCase().includes(query) ||
        tx.reference.toLowerCase().includes(query)
      );
    });
    return typeof limit === 'number' ? list.slice(0, limit) : list;
  }, [transactions, search, typeFilter, limit]);

  async function submitDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeTxId || !disputeReason.trim() || !onRaiseDispute) {
      return;
    }
    await onRaiseDispute(disputeTxId, disputeReason);
    setDisputeTxId(null);
    setDisputeReason('');
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Statements &amp; Transactions
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Settled, pending, and reversed entries across authorized wallets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search counterparty or ref..."
              aria-label="Search ledger transactions"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by entry type"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  typeFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => exportTransactionsCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Export Statement</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewTransaction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Record Entry</span>
          </button>
        </div>
      </div>

      {disputeTxId && (
        <form
          onSubmit={(e) => void submitDispute(e)}
          className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-amber-50/70 px-6 py-3"
        >
          <span className="text-xs font-medium text-slate-800">
            Raise dispute on {disputeTxId}:
          </span>
          <input
            type="text"
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="Describe unauthorized or duplicate charge..."
            className="min-w-[240px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Submit Dispute
          </button>
          <button
            type="button"
            onClick={() => setDisputeTxId(null)}
            className="text-xs text-slate-600 hover:underline"
          >
            Cancel
          </button>
        </form>
      )}

      {loading ? (
        <div className="space-y-2 p-6">
          {Array.from({length: 6}).map((_, idx) => (
            <div key={idx} className="h-10 animate-pulse rounded bg-slate-100" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            No matching ledger entries
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Adjust your search terms or filter selection, or record a new entry.
          </p>
          {(search || typeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
              }}
              className="mt-3 text-xs font-medium text-blue-600 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-6 pr-4">Date</th>
                <th className="py-2.5 pr-4">Counterparty</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4">Wallet</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4 text-right">Amount</th>
                {onRaiseDispute && <th className="py-2.5 pr-6 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((tx) => (
                <tr key={tx.id} className="h-11 hover:bg-slate-50/70">
                  <td className="py-2.5 pl-6 pr-4 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {tx.date}
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="font-medium text-slate-900">{tx.counterparty}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {tx.reference}
                    </div>
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600 whitespace-nowrap">
                    {tx.category}
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600 whitespace-nowrap">
                    {tx.accountName}
                  </td>
                  <td className="py-2.5 pr-4 text-xs whitespace-nowrap">
                    <span
                      className={
                        tx.status === 'Settled'
                          ? 'font-medium text-emerald-700'
                          : tx.status === 'Reversed'
                            ? 'font-medium text-blue-700'
                            : 'font-medium text-amber-700'
                      }
                    >
                      {tx.status}
                    </span>
                  </td>
                  <td
                    className={`py-2.5 pr-4 text-right font-mono text-sm font-medium whitespace-nowrap tabular-nums ${
                      tx.type === 'credit' || tx.type === 'refund'
                        ? 'text-emerald-700'
                        : tx.type === 'debit'
                          ? 'text-slate-900'
                          : 'text-blue-700'
                    }`}
                  >
                    {formatSignedAmount(tx.amount, tx.type)}
                  </td>
                  {onRaiseDispute && (
                    <td className="py-2.5 pr-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDisputeTxId(tx.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-700"
                      >
                        <Flag className="h-3 w-3" aria-hidden="true" />
                        <span>Dispute</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
