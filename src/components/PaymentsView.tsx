import {Plus, RotateCcw} from 'lucide-react';
import {useState} from 'react';
import type {
  AccountRecord,
  BeneficiaryRecord,
  BudgetRecord,
  PaymentIntentRecord,
  UserRole,
} from '../types/fincore';
import {formatCurrency} from '../utils/currency';
import {BudgetsPanel} from './BudgetsPanel';

interface PaymentsViewProps {
  role: UserRole;
  accounts: AccountRecord[];
  beneficiaries: BeneficiaryRecord[];
  paymentIntents: PaymentIntentRecord[];
  budgets: BudgetRecord[];
  loading: boolean;
  submitting: boolean;
  onAddBeneficiary: (input: {
    name: string;
    bankName: string;
    routingCode: string;
    accountLast4: string;
  }) => Promise<void>;
  onCreatePaymentIntent: (input: {
    walletId: string;
    beneficiaryId: string;
    amount: number;
    confirmImmediately: boolean;
    idempotencyKey?: string;
  }) => Promise<unknown>;
  onRefundIntent: (intentId: string, reason?: string) => Promise<void>;
  onUpdateBudget: (budgetId: string, monthlyLimit: number) => Promise<void>;
}

export function PaymentsView({
  role,
  accounts,
  beneficiaries,
  paymentIntents,
  budgets,
  loading,
  submitting,
  onAddBeneficiary,
  onCreatePaymentIntent,
  onRefundIntent,
  onUpdateBudget,
}: PaymentsViewProps) {
  const [benName, setBenName] = useState('');
  const [bankName, setBankName] = useState('');
  const [routingCode, setRoutingCode] = useState('021000021');
  const [accountLast4, setAccountLast4] = useState('4410');
  const [benError, setBenError] = useState<string | null>(null);

  const [walletId, setWalletId] = useState(accounts[0]?.id || '');
  const [beneficiaryId, setBeneficiaryId] = useState(beneficiaries[0]?.id || '');
  const [intentAmount, setIntentAmount] = useState('1200');
  const [intentError, setIntentError] = useState<string | null>(null);

  const canRefund = role === 'finance_admin' || role === 'platform_admin';

  async function submitBeneficiary(e: React.FormEvent) {
    e.preventDefault();
    setBenError(null);
    try {
      await onAddBeneficiary({
        name: benName,
        bankName,
        routingCode,
        accountLast4,
      });
      setBenName('');
      setBankName('');
    } catch (err) {
      setBenError(err instanceof Error ? err.message : 'Unable to add beneficiary.');
    }
  }

  async function submitIntent(e: React.FormEvent) {
    e.preventDefault();
    setIntentError(null);
    const chosenWallet = walletId || accounts[0]?.id || '';
    const chosenBen = beneficiaryId || beneficiaries[0]?.id || '';
    const amt = Number(intentAmount);
    if (!chosenWallet || !chosenBen || !Number.isFinite(amt) || amt <= 0) {
      setIntentError('Select a wallet, beneficiary, and positive amount.');
      return;
    }
    try {
      await onCreatePaymentIntent({
        walletId: chosenWallet,
        beneficiaryId: chosenBen,
        amount: amt,
        confirmImmediately: true,
        idempotencyKey: `pi-${Date.now()}`,
      });
      setIntentAmount('1200');
    } catch (err) {
      setIntentError(
        err instanceof Error ? err.message : 'Unable to execute payment intent.',
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Verified Beneficiaries
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              External payout recipients for simulated ACH &amp; wire transfers
            </p>
          </div>

          <form
            onSubmit={(e) => void submitBeneficiary(e)}
            className="space-y-3 border-b border-slate-200 bg-slate-50/70 px-6 py-4"
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={benName}
                onChange={(e) => setBenName(e.target.value)}
                placeholder="Beneficiary name"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
              />
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Bank name"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
              />
              <input
                type="text"
                value={routingCode}
                onChange={(e) => setRoutingCode(e.target.value)}
                placeholder="9-digit routing"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={accountLast4}
                  onChange={(e) => setAccountLast4(e.target.value)}
                  placeholder="Last 4"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>
            {benError && <p className="text-xs text-rose-600">{benError}</p>}
          </form>

          <div className="divide-y divide-slate-200">
            {beneficiaries.map((ben) => (
              <div key={ben.id} className="flex items-center justify-between px-6 py-3.5">
                <div>
                  <div className="text-sm font-medium text-slate-900">{ben.name}</div>
                  <div className="text-xs text-slate-500">
                    {ben.bankName} · Routing {ben.routingCode} · •••• {ben.accountLast4}
                  </div>
                </div>
                <span className="text-xs font-medium text-emerald-700">Verified</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Payment Intents &amp; Reversals
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Includes deterministic 1.50% + $0.30 fee calculation and role-gated refunds
            </p>
          </div>

          <form
            onSubmit={(e) => void submitIntent(e)}
            className="border-b border-slate-200 bg-slate-50/70 px-6 py-4"
          >
            <div className="grid gap-3 sm:grid-cols-4">
              <select
                value={walletId || accounts[0]?.id || ''}
                onChange={(e) => setWalletId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>

              <select
                value={beneficiaryId || beneficiaries[0]?.id || ''}
                onChange={(e) => setBeneficiaryId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
              >
                {beneficiaries.map((ben) => (
                  <option key={ben.id} value={ben.id}>
                    {ben.name}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min="1"
                step="0.01"
                value={intentAmount}
                onChange={(e) => setIntentAmount(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
              />

              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap hover:bg-blue-700 disabled:opacity-60"
              >
                Create &amp; Settle
              </button>
            </div>
            {intentError && <p className="mt-2 text-xs text-rose-600">{intentError}</p>}
          </form>

          <div className="divide-y divide-slate-200">
            {paymentIntents.map((pi) => (
              <div
                key={pi.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {pi.beneficiaryName}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {pi.id} · {pi.walletName} · Fee {formatCurrency(pi.feeCents / 100)} ·{' '}
                    <span className="font-medium text-slate-700">{pi.status}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(pi.amountCents / 100)}
                  </span>
                  {pi.status === 'SUCCEEDED' && canRefund && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void onRefundIntent(pi.id, 'Operator reversal')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Refund</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <BudgetsPanel
        budgets={budgets}
        loading={loading}
        submitting={submitting}
        onUpdateLimit={onUpdateBudget}
      />
    </div>
  );
}
