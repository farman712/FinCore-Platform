import {useCallback, useEffect, useState} from 'react';
import {fincoreApi} from '../services/fincoreApi';
import type {
  CreateAccountInput,
  CreateTransactionInput,
  FineCoreOverview,
  TransferFundsInput,
  UserRole,
} from '../types/fincore';

export function useFineCore() {
  const [data, setData] = useState<FineCoreOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await fincoreApi.getOverview();
      setData(overview);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load FineCore data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const switchRole = useCallback(
    async (role: UserRole, mfaCode = '123456') => {
      setSubmitting(true);
      try {
        await fincoreApi.switchRoleSession(role, mfaCode);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const recordTransaction = useCallback(
    async (input: CreateTransactionInput) => {
      setSubmitting(true);
      try {
        await fincoreApi.createTransaction(input);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const executeTransfer = useCallback(
    async (input: TransferFundsInput) => {
      setSubmitting(true);
      try {
        const res = await fincoreApi.transferFunds(input);
        await refresh();
        return res;
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const addAccount = useCallback(
    async (input: CreateAccountInput) => {
      setSubmitting(true);
      try {
        await fincoreApi.createAccount(input);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const addBeneficiary = useCallback(
    async (input: {
      name: string;
      bankName: string;
      routingCode: string;
      accountLast4: string;
    }) => {
      setSubmitting(true);
      try {
        await fincoreApi.createBeneficiary(input);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const createPaymentIntent = useCallback(
    async (input: {
      walletId: string;
      beneficiaryId: string;
      amount: number;
      confirmImmediately: boolean;
      idempotencyKey?: string;
    }) => {
      setSubmitting(true);
      try {
        const res = await fincoreApi.createPaymentIntent(input);
        await refresh();
        return res;
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const refundIntent = useCallback(
    async (intentId: string, reason?: string) => {
      setSubmitting(true);
      try {
        await fincoreApi.refundPaymentIntent(intentId, reason);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const openDispute = useCallback(
    async (transactionId: string, reason: string) => {
      setSubmitting(true);
      try {
        await fincoreApi.openDispute(transactionId, reason);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const resolveDispute = useCallback(
    async (
      disputeId: string,
      decision: 'RESOLVED_REFUNDED' | 'REJECTED',
      resolutionNote: string,
    ) => {
      setSubmitting(true);
      try {
        await fincoreApi.resolveDispute(disputeId, decision, resolutionNote);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const simulateWebhook = useCallback(
    async (input: {
      providerEventId: string;
      eventType: string;
      amount: number;
    }) => {
      setSubmitting(true);
      try {
        const res = await fincoreApi.simulateWebhook(input);
        await refresh();
        return res;
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const updateRiskAlert = useCallback(
    async (alertId: string, status: 'ACKNOWLEDGED' | 'DISMISSED') => {
      setSubmitting(true);
      try {
        await fincoreApi.updateRiskAlert(alertId, status);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const updateBudget = useCallback(
    async (budgetId: string, monthlyLimit: number) => {
      setSubmitting(true);
      try {
        await fincoreApi.updateBudgetLimit(budgetId, monthlyLimit);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  const decideProposal = useCallback(
    async (proposalId: string, decision: 'APPROVED' | 'REJECTED') => {
      setSubmitting(true);
      try {
        await fincoreApi.decideAiProposal(proposalId, decision);
        await refresh();
      } finally {
        setSubmitting(false);
      }
    },
    [refresh],
  );

  return {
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
  };
}
