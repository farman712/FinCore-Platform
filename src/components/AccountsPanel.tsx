import {Landmark, Plus} from 'lucide-react';
import {useState} from 'react';
import type {
  AccountKind,
  AccountRecord,
  CreateAccountInput,
} from '../types/fincore';
import {formatCurrency} from '../utils/currency';

interface AccountsPanelProps {
  accounts: AccountRecord[];
  loading: boolean;
  submitting: boolean;
  onCreateAccount: (input: CreateAccountInput) => Promise<void>;
  compact?: boolean;
}

const ACCOUNT_KINDS: AccountKind[] = [
  'CustomerWallet',
  'Operating',
  'Treasury',
  'Reserve',
  'Card',
];

export function AccountsPanel({
  accounts,
  loading,
  submitting,
  onCreateAccount,
  compact = false,
}: AccountsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('FinCore Clearing');
  const [kind, setKind] = useState<AccountKind>('CustomerWallet');
  const [initialBalance, setInitialBalance] = useState('5000');
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const amount = Number(initialBalance);
    if (!name.trim() || !institution.trim()) {
      setFormError('Wallet name and institution are required.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setFormError('Initial balance must be zero or greater.');
      return;
    }

    try {
      await onCreateAccount({
        name,
        institution,
        kind,
        initialBalance: amount,
      });
      setName('');
      setInitialBalance('5000');
      setShowForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to add wallet.',
      );
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Wallets &amp; Accounts
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Simulated balances scoped to your current role
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Plus className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span>{showForm ? 'Close' : 'Add Wallet'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="border-b border-slate-200 bg-slate-50/70 px-6 py-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Wallet name"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Institution"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as AccountKind)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {ACCOUNT_KINDS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="0.01"
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
                placeholder="Opening USD"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:bg-blue-700 disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </div>
          {formError && (
            <p className="mt-2 text-xs text-rose-600">{formError}</p>
          )}
        </form>
      )}

      {loading ? (
        <div className="divide-y divide-slate-200 px-6">
          {Array.from({length: 4}).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between py-4">
              <div className="h-4 w-44 animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {accounts.map((account) => (
            <div
              key={account.id}
              className={`flex items-center justify-between gap-4 px-6 ${
                compact ? 'py-3.5' : 'py-4'
              } hover:bg-slate-50/60`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                  <Landmark className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {account.name}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {account.institution} · {account.kind} · •••• {account.mask} · v{account.version}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(account.balance)}
                </div>
                <div className="text-[11px] text-slate-400">Simulated {account.currency}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
