export type FineCoreTab =
  | 'overview'
  | 'ledger'
  | 'payments'
  | 'operations'
  | 'copilot';

export type UserRole =
  | 'customer'
  | 'support_agent'
  | 'operations_analyst'
  | 'finance_admin'
  | 'platform_admin';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  mfaVerified: boolean;
}

export type AccountKind =
  | 'Operating'
  | 'Treasury'
  | 'Reserve'
  | 'Card'
  | 'CustomerWallet';

export interface AccountRecord {
  id: string;
  ownerId: string;
  name: string;
  institution: string;
  mask: string;
  kind: AccountKind;
  balanceCents: number;
  balance: number;
  heldCents: number;
  currency: 'USD';
  version: number;
  updatedAt: string;
}

export interface BeneficiaryRecord {
  id: string;
  ownerId: string;
  name: string;
  bankName: string;
  routingCode: string;
  accountLast4: string;
  verified: boolean;
  createdAt: string;
}

export type TransactionType = 'credit' | 'debit' | 'transfer' | 'refund';
export type TransactionStatus = 'Settled' | 'Pending' | 'Reversed' | 'Failed';

export interface TransactionRecord {
  id: string;
  idempotencyKey?: string;
  date: string;
  counterparty: string;
  category: string;
  accountId: string;
  accountName: string;
  type: TransactionType;
  status: TransactionStatus;
  amountCents: number;
  amount: number;
  reference: string;
}

export interface LedgerEntryRecord {
  id: string;
  transactionId: string;
  walletId: string;
  walletName: string;
  direction: 'DEBIT' | 'CREDIT';
  amountCents: number;
  balanceAfterCents: number;
  createdAt: string;
}

export type PaymentIntentStatus =
  | 'REQUIRES_CONFIRMATION'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REFUNDED';

export interface PaymentIntentRecord {
  id: string;
  idempotencyKey?: string;
  walletId: string;
  walletName: string;
  beneficiaryId?: string;
  beneficiaryName: string;
  amountCents: number;
  feeCents: number;
  status: PaymentIntentStatus;
  providerEventId?: string;
  createdAt: string;
}

export type DisputeStatus =
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'RESOLVED_REFUNDED'
  | 'REJECTED';

export interface DisputeRecord {
  id: string;
  transactionId: string;
  transactionRef: string;
  openedBy: string;
  reason: string;
  status: DisputeStatus;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookEventRecord {
  id: string;
  provider: string;
  providerEventId: string;
  eventType: string;
  signatureVerified: boolean;
  reconciled: boolean;
  amountCents: number;
  duplicateHits: number;
  receivedAt: string;
}

export interface RiskAlertRecord {
  id: string;
  transactionId?: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  score: number;
  reason: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'DISMISSED';
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId: string;
  summary: string;
  createdAt: string;
}

export interface BudgetRecord {
  id: string;
  category: string;
  monthlyLimit: number;
  spent: number;
}

export interface MonthlyCashflowPoint {
  month: string;
  inflow: number;
  outflow: number;
}

export interface AiProposalRecord {
  id: string;
  toolName: 'propose_refund' | 'propose_dispute_resolution';
  arguments: Record<string, string>;
  rationale: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  requestedByRole: UserRole;
  approvedBy?: string;
  createdAt: string;
}

export interface AiAssistResponse {
  answer: string;
  citations: Array<{id: string; label: string}>;
  model: string;
  correlationId: string;
  proposal?: AiProposalRecord;
}

export interface FineCoreOverview {
  session: SessionUser;
  summary: {
    totalLiquidity: number;
    monthlyInflow: number;
    monthlyOutflow: number;
    netCashflow: number;
    ledgerDebitsCents: number;
    ledgerCreditsCents: number;
    ledgerBalanced: boolean;
    openDisputes: number;
    openRiskAlerts: number;
  };
  accounts: AccountRecord[];
  beneficiaries: BeneficiaryRecord[];
  transactions: TransactionRecord[];
  ledgerEntries: LedgerEntryRecord[];
  paymentIntents: PaymentIntentRecord[];
  disputes: DisputeRecord[];
  webhookEvents: WebhookEventRecord[];
  riskAlerts: RiskAlertRecord[];
  auditLogs: AuditLogRecord[];
  budgets: BudgetRecord[];
  cashflowHistory: MonthlyCashflowPoint[];
  aiProposals: AiProposalRecord[];
}

export interface CreateTransactionInput {
  counterparty: string;
  category: string;
  accountId: string;
  type: 'credit' | 'debit';
  amount: number;
  date?: string;
}

export interface TransferFundsInput {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  memo?: string;
  idempotencyKey?: string;
}

export interface CreateAccountInput {
  name: string;
  institution: string;
  kind: AccountKind;
  initialBalance: number;
}

export interface GeneratedFile {
  path: string;
  content: string;
}
