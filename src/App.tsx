import {Download} from 'lucide-react';
import {useState} from 'react';
import {AccountsPanel} from './components/AccountsPanel';
import {AiCopilotView} from './components/AiCopilotView';
import {CashflowChart} from './components/CashflowChart';
import {Header} from './components/Header';
import {KpiStrip} from './components/KpiStrip';
import {LedgerView} from './components/LedgerView';
import {OperationsView} from './components/OperationsView';
import {PaymentsView} from './components/PaymentsView';
import {TransactionModal} from './components/TransactionModal';
import {TransactionsTable} from './components/TransactionsTable';
import {TransferModal} from './components/TransferModal';
import {useFineCore} from './hooks/useFineCore';
import type {FineCoreTab, UserRole} from './types/fincore';

const ROLE_OPTIONS: Array<{value: UserRole; label: string}> = [
  {value: 'finance_admin', label: 'Finance Admin (Sophia Lin)'},
  {value: 'operations_analyst', label: 'Operations Analyst (Marcus Vance)'},
  {value: 'support_agent', label: 'Support Agent (Elena Brooks)'},
  {value: 'customer', label: 'Customer (Maya Patel)'},
  {value: 'platform_admin', label: 'Platform Admin (Devon Carter)'},
];

export default function App() {
  const [activeTab, setActiveTab] = useState<FineCoreTab>('overview');
  const [transferOpen, setTransferOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);

  const {
    data,
    loading,
    error,
    submitting,
    refresh,
    switchRole,
    recordTransaction,
    executeTransfer,
    addAccount,
    addBeneficiary,
    createPaymentIntent,
    refundIntent,
    openDispute,
    resolveDispute,
    simulateWebhook,
    updateRiskAlert,
    updateBudget,
    decideProposal,
  } = useFineCore();

  const session = data?.session;
  const accounts = data?.accounts ?? [];
  const beneficiaries = data?.beneficiaries ?? [];
  const transactions = data?.transactions ?? [];
  const ledgerEntries = data?.ledgerEntries ?? [];
  const paymentIntents = data?.paymentIntents ?? [];
  const disputes = data?.disputes ?? [];
  const webhookEvents = data?.webhookEvents ?? [];
  const riskAlerts = data?.riskAlerts ?? [];
  const auditLogs = data?.auditLogs ?? [];
  const budgets = data?.budgets ?? [];
  const cashflowHistory = data?.cashflowHistory ?? [];
  const aiProposals = data?.aiProposals ?? [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenTransfer={() => setTransferOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 px-6 py-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {activeTab === 'overview' && 'Simulated Financial Core & Treasury'}
              {activeTab === 'ledger' && 'General Ledger & Double-Entry Journal'}
              {activeTab === 'payments' && 'Beneficiaries, Payment Intents & Budgets'}
              {activeTab === 'operations' && 'Disputes, Webhooks, Risk & Audit Trail'}
              {activeTab === 'copilot' && 'Grounded AI Copilot & Approvals'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Simulated sandbox environment · No real funds or banking credentials · Role-enforced server API
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label htmlFor="role-switcher" className="text-xs font-medium text-slate-600">
              Active Role:
            </label>
            <select
              id="role-switcher"
              value={session?.role || 'finance_admin'}
              disabled={submitting}
              onChange={(e) => void switchRole(e.target.value as UserRole, '123456')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setTxModalOpen(true)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 hover:text-slate-900"
            >
              Record Entry
            </button>
            <button
              type="button"
              onClick={() => void refresh()}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 hover:text-slate-900"
            >
              Refresh
            </button>
            <a
              href="/api/fincore/project.zip"
              download="fincore-platform.zip"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 hover:text-slate-900"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              <span>Download Project ZIP</span>
            </a>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm text-rose-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void refresh()}
              className="font-medium underline shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <>
            <KpiStrip
              summary={data?.summary ?? null}
              accountCount={accounts.length}
              loading={loading}
            />

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <CashflowChart history={cashflowHistory} loading={loading} />
              </div>
              <div className="lg:col-span-5">
                <AccountsPanel
                  accounts={accounts}
                  loading={loading}
                  submitting={submitting}
                  onCreateAccount={addAccount}
                  compact
                />
              </div>
            </div>

            <TransactionsTable
              transactions={transactions}
              loading={loading}
              onOpenNewTransaction={() => setTxModalOpen(true)}
              onRaiseDispute={openDispute}
              limit={6}
            />
          </>
        )}

        {activeTab === 'ledger' && (
          <LedgerView
            transactions={transactions}
            ledgerEntries={ledgerEntries}
            debitsCents={data?.summary.ledgerDebitsCents ?? 0}
            creditsCents={data?.summary.ledgerCreditsCents ?? 0}
            balanced={data?.summary.ledgerBalanced ?? true}
            loading={loading}
            onOpenNewTransaction={() => setTxModalOpen(true)}
            onRaiseDispute={openDispute}
          />
        )}

        {activeTab === 'payments' && (
          <PaymentsView
            role={session?.role || 'customer'}
            accounts={accounts}
            beneficiaries={beneficiaries}
            paymentIntents={paymentIntents}
            budgets={budgets}
            loading={loading}
            submitting={submitting}
            onAddBeneficiary={addBeneficiary}
            onCreatePaymentIntent={createPaymentIntent}
            onRefundIntent={refundIntent}
            onUpdateBudget={updateBudget}
          />
        )}

        {activeTab === 'operations' && (
          <OperationsView
            role={session?.role || 'customer'}
            accounts={accounts}
            disputes={disputes}
            webhookEvents={webhookEvents}
            riskAlerts={riskAlerts}
            auditLogs={auditLogs}
            submitting={submitting}
            onResolveDispute={resolveDispute}
            onSimulateWebhook={simulateWebhook}
            onUpdateRiskAlert={updateRiskAlert}
            onConcurrentTransferTest={executeTransfer}
          />
        )}

        {activeTab === 'copilot' && (
          <AiCopilotView
            role={session?.role || 'customer'}
            proposals={aiProposals}
            submitting={submitting}
            onDecideProposal={decideProposal}
            onRefresh={refresh}
          />
        )}
      </main>

      <TransferModal
        open={transferOpen}
        accounts={accounts}
        submitting={submitting}
        onClose={() => setTransferOpen(false)}
        onSubmit={async (input) => {
          await executeTransfer({
            ...input,
            idempotencyKey: `xfer-${Date.now()}`,
          });
        }}
      />

      <TransactionModal
        open={txModalOpen}
        accounts={accounts}
        submitting={submitting}
        onClose={() => setTxModalOpen(false)}
        onSubmit={recordTransaction}
      />
    </div>
  );
}
