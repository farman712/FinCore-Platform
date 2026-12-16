import type {LedgerEntryRecord, TransactionRecord} from '../types/fincore';
import {formatCurrency} from '../utils/currency';
import {TransactionsTable} from './TransactionsTable';

interface LedgerViewProps {
  transactions: TransactionRecord[];
  ledgerEntries: LedgerEntryRecord[];
  debitsCents: number;
  creditsCents: number;
  balanced: boolean;
  loading: boolean;
  onOpenNewTransaction: () => void;
  onRaiseDispute: (transactionId: string, reason: string) => Promise<void>;
}

export function LedgerView({
  transactions,
  ledgerEntries,
  debitsCents,
  creditsCents,
  balanced,
  loading,
  onOpenNewTransaction,
  onRaiseDispute,
}: LedgerViewProps) {
  return (
    <div className="space-y-6">
      <TransactionsTable
        transactions={transactions}
        loading={loading}
        onOpenNewTransaction={onOpenNewTransaction}
        onRaiseDispute={onRaiseDispute}
      />

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Immutable Double-Entry Journal
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Every settled financial event writes balanced DEBIT and CREDIT journal lines
            </p>
          </div>

          <div className="text-xs font-mono tabular-nums text-slate-700">
            <span>Debits {formatCurrency(debitsCents / 100)}</span>
            <span className="mx-2 text-slate-400">·</span>
            <span>Credits {formatCurrency(creditsCents / 100)}</span>
            <span className="mx-2 text-slate-400">·</span>
            <span className={balanced ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
              {balanced ? 'Invariant Verified' : 'Imbalance Detected'}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-6 pr-4">Journal ID</th>
                <th className="py-2.5 pr-4">Transaction</th>
                <th className="py-2.5 pr-4">Wallet</th>
                <th className="py-2.5 pr-4">Direction</th>
                <th className="py-2.5 pr-4 text-right">Amount</th>
                <th className="py-2.5 pl-4 pr-6 text-right">Balance After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {ledgerEntries.slice(0, 20).map((entry) => (
                <tr key={entry.id} className="h-10 hover:bg-slate-50/60">
                  <td className="py-2 pl-6 pr-4 font-mono text-xs text-slate-500">
                    {entry.id}
                  </td>
                  <td className="py-2 pr-4 font-mono text-xs text-slate-600">
                    {entry.transactionId}
                  </td>
                  <td className="py-2 pr-4 text-xs font-medium text-slate-900">
                    {entry.walletName}
                  </td>
                  <td className="py-2 pr-4 font-mono text-xs">
                    <span
                      className={
                        entry.direction === 'CREDIT'
                          ? 'font-medium text-emerald-700'
                          : 'font-medium text-slate-700'
                      }
                    >
                      {entry.direction}
                    </span>
                  </td>
                  <td className="py-2 pr-4 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                    {formatCurrency(entry.amountCents / 100)}
                  </td>
                  <td className="py-2 pl-4 pr-6 text-right font-mono text-xs text-slate-500 tabular-nums">
                    {formatCurrency(entry.balanceAfterCents / 100)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
