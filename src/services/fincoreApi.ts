import type {
  AccountRecord,
  AiAssistResponse,
  AiProposalRecord,
  BeneficiaryRecord,
  BudgetRecord,
  CreateAccountInput,
  CreateTransactionInput,
  DisputeRecord,
  FineCoreOverview,
  GeneratedFile,
  PaymentIntentRecord,
  RiskAlertRecord,
  SessionUser,
  TransactionRecord,
  TransferFundsInput,
  UserRole,
  WebhookEventRecord,
} from '../types/fincore';

let activeSessionToken: string | null = null;

function buildHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  };
  if (activeSessionToken) {
    headers.Authorization = `Bearer ${activeSessionToken}`;
  }
  return headers;
}

async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(body.error || 'Request failed');
  }
  return (await res.json()) as T;
}

export const fincoreApi = {
  async switchRoleSession(
    role: UserRole,
    mfaCode: string,
  ): Promise<{user: SessionUser; token: string}> {
    const res = await fetch('/api/fincore/auth/session', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({role, mfaCode}),
    });
    const data = await parseResponse<{user: SessionUser; token: string}>(res);
    activeSessionToken = data.token;
    return data;
  },

  async getOverview(): Promise<FineCoreOverview> {
    const res = await fetch('/api/fincore/overview', {
      headers: buildHeaders(),
    });
    return parseResponse<FineCoreOverview>(res);
  },

  async createAccount(input: CreateAccountInput): Promise<AccountRecord> {
    const res = await fetch('/api/fincore/accounts', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(input),
    });
    return parseResponse<AccountRecord>(res);
  },

  async createBeneficiary(input: {
    name: string;
    bankName: string;
    routingCode: string;
    accountLast4: string;
  }): Promise<BeneficiaryRecord> {
    const res = await fetch('/api/fincore/beneficiaries', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(input),
    });
    return parseResponse<BeneficiaryRecord>(res);
  },

  async createTransaction(
    input: CreateTransactionInput,
  ): Promise<TransactionRecord> {
    const res = await fetch('/api/fincore/transactions', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(input),
    });
    return parseResponse<TransactionRecord>(res);
  },

  async transferFunds(
    input: TransferFundsInput,
  ): Promise<{transaction: TransactionRecord; idempotentReplay: boolean}> {
    const res = await fetch('/api/fincore/transfers', {
      method: 'POST',
      headers: buildHeaders(
        input.idempotencyKey
          ? {'Idempotency-Key': input.idempotencyKey}
          : undefined,
      ),
      body: JSON.stringify(input),
    });
    return parseResponse<{
      transaction: TransactionRecord;
      idempotentReplay: boolean;
    }>(res);
  },

  async createPaymentIntent(input: {
    walletId: string;
    beneficiaryId: string;
    amount: number;
    confirmImmediately: boolean;
    idempotencyKey?: string;
  }): Promise<{intent: PaymentIntentRecord; idempotentReplay: boolean}> {
    const res = await fetch('/api/fincore/payment-intents', {
      method: 'POST',
      headers: buildHeaders(
        input.idempotencyKey
          ? {'Idempotency-Key': input.idempotencyKey}
          : undefined,
      ),
      body: JSON.stringify(input),
    });
    return parseResponse<{
      intent: PaymentIntentRecord;
      idempotentReplay: boolean;
    }>(res);
  },

  async refundPaymentIntent(
    intentId: string,
    reason?: string,
  ): Promise<PaymentIntentRecord> {
    const res = await fetch(
      `/api/fincore/payment-intents/${encodeURIComponent(intentId)}/refund`,
      {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({reason}),
      },
    );
    return parseResponse<PaymentIntentRecord>(res);
  },

  async openDispute(
    transactionId: string,
    reason: string,
  ): Promise<DisputeRecord> {
    const res = await fetch('/api/fincore/disputes', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({transactionId, reason}),
    });
    return parseResponse<DisputeRecord>(res);
  },

  async resolveDispute(
    disputeId: string,
    decision: 'RESOLVED_REFUNDED' | 'REJECTED',
    resolutionNote: string,
  ): Promise<DisputeRecord> {
    const res = await fetch(
      `/api/fincore/disputes/${encodeURIComponent(disputeId)}/resolve`,
      {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({decision, resolutionNote}),
      },
    );
    return parseResponse<DisputeRecord>(res);
  },

  async simulateWebhook(input: {
    providerEventId: string;
    eventType: string;
    amount: number;
  }): Promise<{event: WebhookEventRecord; deduplicated: boolean}> {
    const res = await fetch('/api/fincore/webhooks/simulate', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(input),
    });
    return parseResponse<{event: WebhookEventRecord; deduplicated: boolean}>(
      res,
    );
  },

  async updateRiskAlert(
    alertId: string,
    status: 'ACKNOWLEDGED' | 'DISMISSED',
  ): Promise<RiskAlertRecord> {
    const res = await fetch(
      `/api/fincore/risk-alerts/${encodeURIComponent(alertId)}`,
      {
        method: 'PATCH',
        headers: buildHeaders(),
        body: JSON.stringify({status}),
      },
    );
    return parseResponse<RiskAlertRecord>(res);
  },

  async updateBudgetLimit(
    budgetId: string,
    monthlyLimit: number,
  ): Promise<BudgetRecord> {
    const res = await fetch(
      `/api/fincore/budgets/${encodeURIComponent(budgetId)}`,
      {
        method: 'PATCH',
        headers: buildHeaders(),
        body: JSON.stringify({monthlyLimit}),
      },
    );
    return parseResponse<BudgetRecord>(res);
  },

  async askAiAssistant(question: string): Promise<AiAssistResponse> {
    const res = await fetch('/api/fincore/ai/assist', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({question}),
    });
    return parseResponse<AiAssistResponse>(res);
  },

  async decideAiProposal(
    proposalId: string,
    decision: 'APPROVED' | 'REJECTED',
  ): Promise<AiProposalRecord> {
    const res = await fetch(
      `/api/fincore/ai/proposals/${encodeURIComponent(proposalId)}/decide`,
      {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({decision}),
      },
    );
    return parseResponse<AiProposalRecord>(res);
  },

  async getProjectBundle(): Promise<{
    projectName: string;
    files: GeneratedFile[];
  }> {
    const res = await fetch('/api/fincore/project-bundle', {
      headers: buildHeaders(),
    });
    return parseResponse<{projectName: string; files: GeneratedFile[]}>(res);
  },
};
