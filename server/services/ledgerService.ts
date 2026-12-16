import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AccountKind,
  AccountRecord,
  AiProposalRecord,
  BeneficiaryRecord,
  DisputeRecord,
  DisputeStatus,
  FineCoreOverview,
  FineCoreStore,
  LedgerEntryRecord,
  PaymentIntentRecord,
  SessionUser,
  TransactionRecord,
  TransactionType,
  WebhookEventRecord,
} from '../types/fincore.ts';
import {signWebhookPayload, verifyWebhookSignature} from '../utils/security.ts';

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

function computeProcessingFeeCents(amountCents: number): number {
  // 1.50% + $0.30 banker's rounding equivalent in integer cents
  const pctFee = Math.round((amountCents * 150) / 10000);
  return pctFee + 30;
}

const INITIAL_STORE: FineCoreStore = {
  accounts: [
    {
      id: 'acc-operating',
      ownerId: 'usr-finance-01',
      name: 'Primary Operating',
      institution: 'Mercury Bank',
      mask: '4821',
      kind: 'Operating',
      balanceCents: 14892050,
      balance: 148920.5,
      heldCents: 0,
      currency: 'USD',
      version: 1,
      updatedAt: '2026-12-16T08:00:00.000Z',
    },
    {
      id: 'acc-treasury',
      ownerId: 'usr-finance-01',
      name: 'Treasury Yield',
      institution: 'JPMorgan Chase',
      mask: '9014',
      kind: 'Treasury',
      balanceCents: 41250000,
      balance: 412500.0,
      heldCents: 0,
      currency: 'USD',
      version: 1,
      updatedAt: '2026-12-16T08:00:00.000Z',
    },
    {
      id: 'acc-reserve',
      ownerId: 'usr-finance-01',
      name: 'Tax & Payroll Reserve',
      institution: 'Silicon Valley Commercial',
      mask: '3370',
      kind: 'Reserve',
      balanceCents: 9430000,
      balance: 94300.0,
      heldCents: 0,
      currency: 'USD',
      version: 1,
      updatedAt: '2026-12-16T08:00:00.000Z',
    },
    {
      id: 'acc-customer-wallet',
      ownerId: 'usr-customer-01',
      name: 'Maya Patel Wallet',
      institution: 'FinCore Clearing',
      mask: '6190',
      kind: 'CustomerWallet',
      balanceCents: 2465000,
      balance: 24650.0,
      heldCents: 0,
      currency: 'USD',
      version: 1,
      updatedAt: '2026-12-16T08:00:00.000Z',
    },
    {
      id: 'acc-clearing',
      ownerId: 'usr-platform-01',
      name: 'External Settlement Pool',
      institution: 'FinCore Clearing House',
      mask: '0001',
      kind: 'Reserve',
      balanceCents: 100000000,
      balance: 1000000.0,
      heldCents: 0,
      currency: 'USD',
      version: 1,
      updatedAt: '2026-12-16T08:00:00.000Z',
    },
  ],
  beneficiaries: [
    {
      id: 'ben-01',
      ownerId: 'usr-customer-01',
      name: 'Northstar Logistics LLC',
      bankName: 'Citibank NA',
      routingCode: '021000089',
      accountLast4: '8834',
      verified: true,
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'ben-02',
      ownerId: 'usr-finance-01',
      name: 'Google Cloud EMEA',
      bankName: 'Bank of America',
      routingCode: '026009593',
      accountLast4: '5519',
      verified: true,
      createdAt: '2026-12-03T14:20:00.000Z',
    },
  ],
  transactions: [
    {
      id: 'tx-1008',
      date: '2026-12-15',
      counterparty: 'Stripe Payout — Enterprise Subscriptions',
      category: 'Revenue',
      accountId: 'acc-operating',
      accountName: 'Primary Operating',
      type: 'credit',
      status: 'Settled',
      amountCents: 4680000,
      amount: 46800.0,
      reference: 'ACH-99241',
    },
    {
      id: 'tx-1007',
      date: '2026-12-14',
      counterparty: 'Gusto Payroll Run — Dec Cycle',
      category: 'Payroll',
      accountId: 'acc-reserve',
      accountName: 'Tax & Payroll Reserve',
      type: 'debit',
      status: 'Settled',
      amountCents: 2840000,
      amount: 28400.0,
      reference: 'PAY-44012',
    },
    {
      id: 'tx-1006',
      date: '2026-12-13',
      counterparty: 'Google Cloud Platform',
      category: 'Infrastructure',
      accountId: 'acc-operating',
      accountName: 'Primary Operating',
      type: 'debit',
      status: 'Settled',
      amountCents: 428040,
      amount: 4280.4,
      reference: 'INV-88201',
    },
    {
      id: 'tx-1005',
      date: '2026-12-11',
      counterparty: 'Northstar Logistics — Annual Contract',
      category: 'Revenue',
      accountId: 'acc-customer-wallet',
      accountName: 'Maya Patel Wallet',
      type: 'credit',
      status: 'Settled',
      amountCents: 1250000,
      amount: 12500.0,
      reference: 'WIRE-7019',
    },
    {
      id: 'tx-1004',
      date: '2026-12-10',
      counterparty: 'Treasury Sweep Allocation',
      category: 'Internal Transfer',
      accountId: 'acc-treasury',
      accountName: 'Treasury Yield',
      type: 'transfer',
      status: 'Settled',
      amountCents: 2500000,
      amount: 25000.0,
      reference: 'XFER-3190',
    },
  ],
  ledgerEntries: [
    {
      id: 'le-1',
      transactionId: 'tx-1008',
      walletId: 'acc-clearing',
      walletName: 'External Settlement Pool',
      direction: 'DEBIT',
      amountCents: 4680000,
      balanceAfterCents: 100000000,
      createdAt: '2026-12-15T12:00:00.000Z',
    },
    {
      id: 'le-2',
      transactionId: 'tx-1008',
      walletId: 'acc-operating',
      walletName: 'Primary Operating',
      direction: 'CREDIT',
      amountCents: 4680000,
      balanceAfterCents: 14892050,
      createdAt: '2026-12-15T12:00:00.000Z',
    },
    {
      id: 'le-3',
      transactionId: 'tx-1004',
      walletId: 'acc-operating',
      walletName: 'Primary Operating',
      direction: 'DEBIT',
      amountCents: 2500000,
      balanceAfterCents: 14892050,
      createdAt: '2026-12-10T09:30:00.000Z',
    },
    {
      id: 'le-4',
      transactionId: 'tx-1004',
      walletId: 'acc-treasury',
      walletName: 'Treasury Yield',
      direction: 'CREDIT',
      amountCents: 2500000,
      balanceAfterCents: 41250000,
      createdAt: '2026-12-10T09:30:00.000Z',
    },
  ],
  paymentIntents: [
    {
      id: 'pi-9001',
      idempotencyKey: 'pi-seed-9001',
      walletId: 'acc-customer-wallet',
      walletName: 'Maya Patel Wallet',
      beneficiaryId: 'ben-01',
      beneficiaryName: 'Northstar Logistics LLC',
      amountCents: 350000,
      feeCents: 5280,
      status: 'SUCCEEDED',
      providerEventId: 'evt_seed_9001',
      createdAt: '2026-12-14T15:10:00.000Z',
    },
    {
      id: 'pi-9002',
      idempotencyKey: 'pi-seed-9002',
      walletId: 'acc-operating',
      walletName: 'Primary Operating',
      beneficiaryId: 'ben-02',
      beneficiaryName: 'Google Cloud EMEA',
      amountCents: 428040,
      feeCents: 6451,
      status: 'REQUIRES_CONFIRMATION',
      createdAt: '2026-12-15T16:40:00.000Z',
    },
  ],
  disputes: [
    {
      id: 'disp-301',
      transactionId: 'tx-1006',
      transactionRef: 'INV-88201',
      openedBy: 'Maya Patel',
      reason: 'Duplicate cloud billing invoice line item flagged for review',
      status: 'UNDER_REVIEW',
      createdAt: '2026-12-14T11:00:00.000Z',
      updatedAt: '2026-12-14T11:00:00.000Z',
    },
  ],
  webhookEvents: [
    {
      id: 'wh-1',
      provider: 'StripeSandbox',
      providerEventId: 'evt_seed_9001',
      eventType: 'payment_intent.succeeded',
      signatureVerified: true,
      reconciled: true,
      amountCents: 350000,
      duplicateHits: 0,
      receivedAt: '2026-12-14T15:10:05.000Z',
    },
  ],
  riskAlerts: [
    {
      id: 'risk-401',
      transactionId: 'tx-1004',
      severity: 'MEDIUM',
      score: 45.0,
      reason: 'High-value transfer ($25,000.00) — decision support indicator for analyst review',
      status: 'OPEN',
      createdAt: '2026-12-10T09:31:00.000Z',
    },
  ],
  auditLogs: [
    {
      id: 'aud-1',
      actorId: 'usr-finance-01',
      actorRole: 'finance_admin',
      action: 'TREASURY_SWEEP_SETTLED',
      resourceType: 'transaction',
      resourceId: 'tx-1004',
      correlationId: 'corr_seed_001',
      summary: 'Settled $25,000.00 double-entry transfer to Treasury Yield',
      createdAt: '2026-12-10T09:30:00.000Z',
    },
  ],
  budgets: [
    {id: 'b-payroll', category: 'Payroll', monthlyLimit: 40000, spent: 28400},
    {id: 'b-infra', category: 'Infrastructure', monthlyLimit: 8500, spent: 4280.4},
    {id: 'b-software', category: 'Software', monthlyLimit: 3200, spent: 1440},
    {id: 'b-ops', category: 'Operations', monthlyLimit: 9000, spent: 3950},
  ],
  cashflowHistory: [
    {month: 'Jul', inflow: 74200, outflow: 46100},
    {month: 'Aug', inflow: 81500, outflow: 49300},
    {month: 'Sep', inflow: 79400, outflow: 44800},
    {month: 'Oct', inflow: 88900, outflow: 51200},
    {month: 'Nov', inflow: 92400, outflow: 48900},
    {month: 'Dec', inflow: 98500, outflow: 38070.4},
  ],
  aiProposals: [],
};

export class LedgerService {
  private readonly storePath: string;
  private cache: FineCoreStore | null = null;
  private lockChain: Promise<unknown> = Promise.resolve();

  constructor(dataDir: string) {
    this.storePath = path.join(dataDir, 'fincore-store.json');
  }

  private async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lockChain.then(fn, fn);
    this.lockChain = run.catch(() => undefined);
    return run;
  }

  private async readStore(): Promise<FineCoreStore> {
    if (this.cache) {
      return this.cache;
    }

    try {
      const raw = await fs.readFile(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<FineCoreStore>;
      // Migrate older minimal store cleanly if needed
      if (!parsed.ledgerEntries || !parsed.beneficiaries || !parsed.paymentIntents) {
        const fresh: FineCoreStore = JSON.parse(JSON.stringify(INITIAL_STORE));
        await this.writeStore(fresh);
        return fresh;
      }
      this.cache = parsed as FineCoreStore;
      return this.cache;
    } catch {
      const cloned: FineCoreStore = JSON.parse(JSON.stringify(INITIAL_STORE));
      await this.writeStore(cloned);
      return cloned;
    }
  }

  private async writeStore(store: FineCoreStore): Promise<void> {
    this.cache = store;
    await fs.mkdir(path.dirname(this.storePath), {recursive: true});
    await fs.writeFile(this.storePath, JSON.stringify(store, null, 2), 'utf8');
  }

  private appendDoubleEntry(
    store: FineCoreStore,
    transactionId: string,
    debitWallet: AccountRecord,
    creditWallet: AccountRecord,
    amountCents: number,
  ): void {
    const now = new Date().toISOString();
    debitWallet.balanceCents -= amountCents;
    debitWallet.balance = fromCents(debitWallet.balanceCents);
    debitWallet.version += 1;
    debitWallet.updatedAt = now;

    creditWallet.balanceCents += amountCents;
    creditWallet.balance = fromCents(creditWallet.balanceCents);
    creditWallet.version += 1;
    creditWallet.updatedAt = now;

    store.ledgerEntries.unshift(
      {
        id: `le-${crypto.randomBytes(4).toString('hex')}`,
        transactionId,
        walletId: creditWallet.id,
        walletName: creditWallet.name,
        direction: 'CREDIT',
        amountCents,
        balanceAfterCents: creditWallet.balanceCents,
        createdAt: now,
      },
      {
        id: `le-${crypto.randomBytes(4).toString('hex')}`,
        transactionId,
        walletId: debitWallet.id,
        walletName: debitWallet.name,
        direction: 'DEBIT',
        amountCents,
        balanceAfterCents: debitWallet.balanceCents,
        createdAt: now,
      },
    );
  }

  private appendAudit(
    store: FineCoreStore,
    actor: SessionUser,
    action: string,
    resourceType: string,
    resourceId: string,
    correlationId: string,
    summary: string,
  ): void {
    store.auditLogs.unshift({
      id: `aud-${crypto.randomBytes(4).toString('hex')}`,
      actorId: actor.id,
      actorRole: actor.role,
      action,
      resourceType,
      resourceId,
      correlationId,
      summary,
      createdAt: new Date().toISOString(),
    });
  }

  async getOverview(session: SessionUser): Promise<FineCoreOverview> {
    const store = await this.readStore();
    const isCustomer = session.role === 'customer';

    const visibleAccounts = isCustomer
      ? store.accounts.filter((a) => a.ownerId === session.id)
      : store.accounts.filter((a) => a.id !== 'acc-clearing');

    const visibleAccountIds = new Set(visibleAccounts.map((a) => a.id));

    const visibleTransactions = isCustomer
      ? store.transactions.filter((tx) => visibleAccountIds.has(tx.accountId))
      : store.transactions;

    const totalLiquidityCents = visibleAccounts.reduce(
      (sum, acc) => sum + acc.balanceCents,
      0,
    );

    const monthlyInflowCents = visibleTransactions
      .filter((tx) => tx.type === 'credit')
      .reduce((sum, tx) => sum + tx.amountCents, 0);

    const monthlyOutflowCents = visibleTransactions
      .filter((tx) => tx.type === 'debit')
      .reduce((sum, tx) => sum + tx.amountCents, 0);

    const ledgerDebitsCents = store.ledgerEntries
      .filter((e) => e.direction === 'DEBIT')
      .reduce((sum, e) => sum + e.amountCents, 0);

    const ledgerCreditsCents = store.ledgerEntries
      .filter((e) => e.direction === 'CREDIT')
      .reduce((sum, e) => sum + e.amountCents, 0);

    return {
      session,
      summary: {
        totalLiquidity: fromCents(totalLiquidityCents),
        monthlyInflow: fromCents(monthlyInflowCents),
        monthlyOutflow: fromCents(monthlyOutflowCents),
        netCashflow: fromCents(monthlyInflowCents - monthlyOutflowCents),
        ledgerDebitsCents,
        ledgerCreditsCents,
        ledgerBalanced: ledgerDebitsCents === ledgerCreditsCents,
        openDisputes: store.disputes.filter(
          (d) => d.status === 'OPEN' || d.status === 'UNDER_REVIEW',
        ).length,
        openRiskAlerts: store.riskAlerts.filter((r) => r.status === 'OPEN').length,
      },
      accounts: visibleAccounts,
      beneficiaries: isCustomer
        ? store.beneficiaries.filter((b) => b.ownerId === session.id)
        : store.beneficiaries,
      transactions: visibleTransactions,
      ledgerEntries: isCustomer
        ? store.ledgerEntries.filter((le) => visibleAccountIds.has(le.walletId))
        : store.ledgerEntries,
      paymentIntents: isCustomer
        ? store.paymentIntents.filter((pi) => visibleAccountIds.has(pi.walletId))
        : store.paymentIntents,
      disputes: store.disputes,
      webhookEvents: isCustomer ? [] : store.webhookEvents,
      riskAlerts: isCustomer ? [] : store.riskAlerts,
      auditLogs: isCustomer
        ? store.auditLogs.filter((a) => a.actorId === session.id)
        : store.auditLogs,
      budgets: store.budgets,
      cashflowHistory: store.cashflowHistory,
      aiProposals: store.aiProposals,
    };
  }

  async createAccount(
    actor: SessionUser,
    correlationId: string,
    input: {
      name: string;
      institution: string;
      kind: AccountKind;
      initialBalance: number;
    },
  ): Promise<AccountRecord> {
    return this.withLock(async () => {
      const store = await this.readStore();
      const cents = toCents(input.initialBalance);
      const account: AccountRecord = {
        id: `acc-${crypto.randomBytes(4).toString('hex')}`,
        ownerId: actor.id,
        name: input.name.trim(),
        institution: input.institution.trim(),
        mask: String(Math.floor(1000 + Math.random() * 9000)),
        kind: input.kind,
        balanceCents: cents,
        balance: fromCents(cents),
        heldCents: 0,
        currency: 'USD',
        version: 1,
        updatedAt: new Date().toISOString(),
      };
      store.accounts.push(account);
      this.appendAudit(
        store,
        actor,
        'ACCOUNT_CREATED',
        'wallet',
        account.id,
        correlationId,
        `Created ${account.kind} account "${account.name}" with ${fromCents(cents)} USD`,
      );
      await this.writeStore(store);
      return account;
    });
  }

  async createBeneficiary(
    actor: SessionUser,
    correlationId: string,
    input: {
      name: string;
      bankName: string;
      routingCode: string;
      accountLast4: string;
    },
  ): Promise<BeneficiaryRecord> {
    return this.withLock(async () => {
      const store = await this.readStore();
      const ben: BeneficiaryRecord = {
        id: `ben-${crypto.randomBytes(4).toString('hex')}`,
        ownerId: actor.id,
        name: input.name.trim(),
        bankName: input.bankName.trim(),
        routingCode: input.routingCode.trim(),
        accountLast4: input.accountLast4.trim().slice(-4),
        verified: true,
        createdAt: new Date().toISOString(),
      };
      store.beneficiaries.unshift(ben);
      this.appendAudit(
        store,
        actor,
        'BENEFICIARY_ADDED',
        'beneficiary',
        ben.id,
        correlationId,
        `Added verified beneficiary ${ben.name} (${ben.bankName} •••• ${ben.accountLast4})`,
      );
      await this.writeStore(store);
      return ben;
    });
  }

  async createTransaction(
    actor: SessionUser,
    correlationId: string,
    input: {
      counterparty: string;
      category: string;
      accountId: string;
      type: Exclude<TransactionType, 'transfer' | 'refund'>;
      amount: number;
      date?: string;
    },
  ): Promise<TransactionRecord> {
    return this.withLock(async () => {
      const store = await this.readStore();
      const account = store.accounts.find((a) => a.id === input.accountId);
      const clearing = store.accounts.find((a) => a.id === 'acc-clearing');
      if (!account || !clearing) {
        throw new Error('ACCOUNT_NOT_FOUND');
      }

      if (actor.role === 'customer' && account.ownerId !== actor.id) {
        throw new Error('FORBIDDEN_ACCOUNT');
      }

      const amountCents = toCents(input.amount);
      if (input.type === 'debit' && account.balanceCents < amountCents) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      const txId = `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      if (input.type === 'credit') {
        this.appendDoubleEntry(store, txId, clearing, account, amountCents);
      } else {
        this.appendDoubleEntry(store, txId, account, clearing, amountCents);
        const budget = store.budgets.find(
          (b) => b.category.toLowerCase() === input.category.trim().toLowerCase(),
        );
        if (budget) {
          budget.spent = Number((budget.spent + fromCents(amountCents)).toFixed(2));
        }
      }

      const latestMonth = store.cashflowHistory[store.cashflowHistory.length - 1];
      if (latestMonth) {
        if (input.type === 'credit') {
          latestMonth.inflow = Number(
            (latestMonth.inflow + fromCents(amountCents)).toFixed(2),
          );
        } else {
          latestMonth.outflow = Number(
            (latestMonth.outflow + fromCents(amountCents)).toFixed(2),
          );
        }
      }

      const tx: TransactionRecord = {
        id: txId,
        date: input.date || new Date().toISOString().slice(0, 10),
        counterparty: input.counterparty.trim(),
        category: input.category.trim(),
        accountId: account.id,
        accountName: account.name,
        type: input.type,
        status: 'Settled',
        amountCents,
        amount: fromCents(amountCents),
        reference: `LED-${Math.floor(10000 + Math.random() * 90000)}`,
      };

      store.transactions.unshift(tx);

      if (amountCents >= 1000000) {
        store.riskAlerts.unshift({
          id: `risk-${crypto.randomBytes(4).toString('hex')}`,
          transactionId: tx.id,
          severity: 'MEDIUM',
          score: 52.0,
          reason: `High-value ${input.type} ($${tx.amount.toFixed(2)}) flagged for analyst decision support`,
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }

      this.appendAudit(
        store,
        actor,
        'LEDGER_ENTRY_SETTLED',
        'transaction',
        tx.id,
        correlationId,
        `Recorded ${input.type} of $${tx.amount.toFixed(2)} on ${account.name}`,
      );

      await this.writeStore(store);
      return tx;
    });
  }

  async transferFunds(
    actor: SessionUser,
    correlationId: string,
    input: {
      fromAccountId: string;
      toAccountId: string;
      amount: number;
      memo?: string;
      idempotencyKey?: string;
    },
  ): Promise<{transaction: TransactionRecord; idempotentReplay: boolean}> {
    if (input.fromAccountId === input.toAccountId) {
      throw new Error('SAME_ACCOUNT');
    }

    return this.withLock(async () => {
      const store = await this.readStore();

      if (input.idempotencyKey) {
        const existing = store.transactions.find(
          (t) => t.idempotencyKey === input.idempotencyKey,
        );
        if (existing) {
          return {transaction: existing, idempotentReplay: true};
        }
      }

      const fromAccount = store.accounts.find((a) => a.id === input.fromAccountId);
      const toAccount = store.accounts.find((a) => a.id === input.toAccountId);
      if (!fromAccount || !toAccount) {
        throw new Error('ACCOUNT_NOT_FOUND');
      }

      if (actor.role === 'customer' && fromAccount.ownerId !== actor.id) {
        throw new Error('FORBIDDEN_ACCOUNT');
      }

      const amountCents = toCents(input.amount);
      if (fromAccount.balanceCents < amountCents) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      const txId = `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      this.appendDoubleEntry(store, txId, fromAccount, toAccount, amountCents);

      const tx: TransactionRecord = {
        id: txId,
        idempotencyKey: input.idempotencyKey,
        date: new Date().toISOString().slice(0, 10),
        counterparty:
          input.memo?.trim() || `${fromAccount.name} → ${toAccount.name}`,
        category: 'Internal Transfer',
        accountId: toAccount.id,
        accountName: `${fromAccount.name} → ${toAccount.name}`,
        type: 'transfer',
        status: 'Settled',
        amountCents,
        amount: fromCents(amountCents),
        reference: `XFER-${Math.floor(1000 + Math.random() * 9000)}`,
      };

      store.transactions.unshift(tx);

      if (amountCents >= 1000000) {
        store.riskAlerts.unshift({
          id: `risk-${crypto.randomBytes(4).toString('hex')}`,
          transactionId: tx.id,
          severity: 'HIGH',
          score: 72.5,
          reason: `Elevated transfer ($${tx.amount.toFixed(2)}) — decision support only`,
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }

      this.appendAudit(
        store,
        actor,
        'TRANSFER_SETTLED',
        'transaction',
        tx.id,
        correlationId,
        `Atomic double-entry transfer of $${tx.amount.toFixed(2)} (${fromAccount.name} → ${toAccount.name})`,
      );

      await this.writeStore(store);
      return {transaction: tx, idempotentReplay: false};
    });
  }

  async createPaymentIntent(
    actor: SessionUser,
    correlationId: string,
    input: {
      walletId: string;
      beneficiaryId: string;
      amount: number;
      confirmImmediately?: boolean;
      idempotencyKey?: string;
    },
  ): Promise<{intent: PaymentIntentRecord; idempotentReplay: boolean}> {
    return this.withLock(async () => {
      const store = await this.readStore();

      if (input.idempotencyKey) {
        const existing = store.paymentIntents.find(
          (pi) => pi.idempotencyKey === input.idempotencyKey,
        );
        if (existing) {
          return {intent: existing, idempotentReplay: true};
        }
      }

      const wallet = store.accounts.find((a) => a.id === input.walletId);
      const beneficiary = store.beneficiaries.find(
        (b) => b.id === input.beneficiaryId,
      );
      const clearing = store.accounts.find((a) => a.id === 'acc-clearing');
      if (!wallet || !beneficiary || !clearing) {
        throw new Error('NOT_FOUND');
      }

      if (actor.role === 'customer' && wallet.ownerId !== actor.id) {
        throw new Error('FORBIDDEN_ACCOUNT');
      }

      const amountCents = toCents(input.amount);
      const feeCents = computeProcessingFeeCents(amountCents);
      const totalCents = amountCents + feeCents;

      if (wallet.balanceCents < totalCents) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      const intentId = `pi-${crypto.randomBytes(4).toString('hex')}`;
      const intent: PaymentIntentRecord = {
        id: intentId,
        idempotencyKey: input.idempotencyKey,
        walletId: wallet.id,
        walletName: wallet.name,
        beneficiaryId: beneficiary.id,
        beneficiaryName: beneficiary.name,
        amountCents,
        feeCents,
        status: input.confirmImmediately ? 'SUCCEEDED' : 'REQUIRES_CONFIRMATION',
        createdAt: new Date().toISOString(),
      };

      if (input.confirmImmediately) {
        const txId = `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        this.appendDoubleEntry(store, txId, wallet, clearing, totalCents);
        const tx: TransactionRecord = {
          id: txId,
          date: new Date().toISOString().slice(0, 10),
          counterparty: `${beneficiary.name} (incl. $${fromCents(feeCents)} fee)`,
          category: 'Beneficiary Payout',
          accountId: wallet.id,
          accountName: wallet.name,
          type: 'debit',
          status: 'Settled',
          amountCents: totalCents,
          amount: fromCents(totalCents),
          reference: `PI-${intentId.toUpperCase()}`,
        };
        store.transactions.unshift(tx);
        intent.providerEventId = `evt_${intentId}`;
      }

      store.paymentIntents.unshift(intent);
      this.appendAudit(
        store,
        actor,
        'PAYMENT_INTENT_CREATED',
        'payment_intent',
        intent.id,
        correlationId,
        `Created payment intent for $${fromCents(amountCents)} to ${beneficiary.name} (fee $${fromCents(feeCents)})`,
      );

      await this.writeStore(store);
      return {intent, idempotentReplay: false};
    });
  }

  async refundPaymentIntent(
    actor: SessionUser,
    correlationId: string,
    intentId: string,
    reason?: string,
  ): Promise<PaymentIntentRecord> {
    return this.withLock(async () => {
      const store = await this.readStore();
      const intent = store.paymentIntents.find((pi) => pi.id === intentId);
      if (!intent) {
        throw new Error('NOT_FOUND');
      }
      if (intent.status !== 'SUCCEEDED') {
        throw new Error('INVALID_STATE');
      }

      const wallet = store.accounts.find((a) => a.id === intent.walletId);
      const clearing = store.accounts.find((a) => a.id === 'acc-clearing');
      if (!wallet || !clearing) {
        throw new Error('NOT_FOUND');
      }

      const totalRefundCents = intent.amountCents + intent.feeCents;
      const txId = `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      this.appendDoubleEntry(store, txId, clearing, wallet, totalRefundCents);

      intent.status = 'REFUNDED';
      store.transactions.unshift({
        id: txId,
        date: new Date().toISOString().slice(0, 10),
        counterparty: `Refund: ${intent.beneficiaryName}${reason ? ` (${reason})` : ''}`,
        category: 'Reversal',
        accountId: wallet.id,
        accountName: wallet.name,
        type: 'refund',
        status: 'Reversed',
        amountCents: totalRefundCents,
        amount: fromCents(totalRefundCents),
        reference: `REV-${intent.id.toUpperCase()}`,
      });

      this.appendAudit(
        store,
        actor,
        'PAYMENT_INTENT_REFUNDED',
        'payment_intent',
        intent.id,
        correlationId,
        `Issued compensating double-entry refund of $${fromCents(totalRefundCents)} to ${wallet.name}`,
      );

      await this.writeStore(store);
      return intent;
    });
  }

  async openDispute(
    actor: SessionUser,
    correlationId: string,
    transactionId: string,
    reason: string,
  ): Promise<DisputeRecord> {
    return this.withLock(async () => {
      const store = await this.readStore();
      const tx = store.transactions.find((t) => t.id === transactionId);
      if (!tx) {
        throw new Error('NOT_FOUND');
      }

      const now = new Date().toISOString();
      const dispute: DisputeRecord = {
        id: `disp-${crypto.randomBytes(3).toString('hex')}`,
        transactionId: tx.id,
        transactionRef: tx.reference,
        openedBy: actor.fullName,
        reason: reason.trim(),
        status: 'OPEN',
        createdAt: now,
        updatedAt: now,
      };
      store.disputes.unshift(dispute);
      this.appendAudit(
        store,
        actor,
        'DISPUTE_OPENED',
        'dispute',
        dispute.id,
        correlationId,
        `Opened dispute on ${tx.reference}: ${dispute.reason}`,
      );
      await this.writeStore(store);
      return dispute;
    });
  }

  async resolveDispute(
    actor: SessionUser,
    correlationId: string,
    disputeId: string,
    decision: Extract<DisputeStatus, 'RESOLVED_REFUNDED' | 'REJECTED'>,
    resolutionNote: string,
  ): Promise<DisputeRecord> {
    return this.withLock(async () => {
      const store = await this.readStore();
      const dispute = store.disputes.find((d) => d.id === disputeId);
      if (!dispute) {
        throw new Error('NOT_FOUND');
      }

      dispute.status = decision;
      dispute.resolutionNote = resolutionNote.trim();
      dispute.updatedAt = new Date().toISOString();

      if (decision === 'RESOLVED_REFUNDED') {
        const tx = store.transactions.find((t) => t.id === dispute.transactionId);
        const wallet = tx
          ? store.accounts.find((a) => a.id === tx.accountId)
          : undefined;
        const clearing = store.accounts.find((a) => a.id === 'acc-clearing');
        if (tx && wallet && clearing) {
          const revId = `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
          this.appendDoubleEntry(store, revId, clearing, wallet, tx.amountCents);
          store.transactions.unshift({
            id: revId,
            date: new Date().toISOString().slice(0, 10),
            counterparty: `Dispute Credit (${tx.reference})`,
            category: 'Dispute Resolution',
            accountId: wallet.id,
            accountName: wallet.name,
            type: 'refund',
            status: 'Settled',
            amountCents: tx.amountCents,
            amount: tx.amount,
            reference: `DSP-${dispute.id.toUpperCase()}`,
          });
        }
      }

      this.appendAudit(
        store,
        actor,
        'DISPUTE_RESOLVED',
        'dispute',
        dispute.id,
        correlationId,
        `Marked dispute ${dispute.id} as ${decision}: ${dispute.resolutionNote}`,
      );

      await this.writeStore(store);
      return dispute;
    });
  }

  async processWebhook(
    actor: SessionUser,
    correlationId: string,
    rawBody: string,
    signature: string,
    parsed: {
      providerEventId: string;
      eventType: string;
      amount: number;
    },
  ): Promise<{event: WebhookEventRecord; deduplicated: boolean}> {
    if (!verifyWebhookSignature(rawBody, signature)) {
      throw new Error('INVALID_SIGNATURE');
    }

    return this.withLock(async () => {
      const store = await this.readStore();
      const existing = store.webhookEvents.find(
        (w) => w.providerEventId === parsed.providerEventId,
      );
      if (existing) {
        existing.duplicateHits += 1;
        this.appendAudit(
          store,
          actor,
          'WEBHOOK_REPLAY_DEDUPLICATED',
          'webhook_event',
          existing.id,
          correlationId,
          `Deduplicated replay of ${existing.providerEventId} (hit #${existing.duplicateHits})`,
        );
        await this.writeStore(store);
        return {event: existing, deduplicated: true};
      }

      const amountCents = toCents(parsed.amount);
      const operating = store.accounts.find((a) => a.id === 'acc-operating');
      const clearing = store.accounts.find((a) => a.id === 'acc-clearing');
      if (operating && clearing && parsed.eventType === 'payment_intent.succeeded') {
        const txId = `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        this.appendDoubleEntry(store, txId, clearing, operating, amountCents);
        store.transactions.unshift({
          id: txId,
          date: new Date().toISOString().slice(0, 10),
          counterparty: `Provider Webhook Settlement (${parsed.providerEventId})`,
          category: 'Revenue',
          accountId: operating.id,
          accountName: operating.name,
          type: 'credit',
          status: 'Settled',
          amountCents,
          amount: fromCents(amountCents),
          reference: parsed.providerEventId.toUpperCase(),
        });
      }

      const record: WebhookEventRecord = {
        id: `wh-${crypto.randomBytes(4).toString('hex')}`,
        provider: 'StripeSandbox',
        providerEventId: parsed.providerEventId,
        eventType: parsed.eventType,
        signatureVerified: true,
        reconciled: true,
        amountCents,
        duplicateHits: 0,
        receivedAt: new Date().toISOString(),
      };
      store.webhookEvents.unshift(record);
      this.appendAudit(
        store,
        actor,
        'WEBHOOK_RECONCILED',
        'webhook_event',
        record.id,
        correlationId,
        `Verified & reconciled ${record.eventType} (${record.providerEventId})`,
      );

      await this.writeStore(store);
      return {event: record, deduplicated: false};
    });
  }

  async simulateSignedWebhook(
    actor: SessionUser,
    correlationId: string,
    input: {providerEventId: string; eventType: string; amount: number},
  ) {
    const payload = JSON.stringify(input);
    const sig = signWebhookPayload(payload);
    return this.processWebhook(actor, correlationId, payload, sig, input);
  }

  async updateRiskAlertStatus(
    actor: SessionUser,
    correlationId: string,
    alertId: string,
    status: 'ACKNOWLEDGED' | 'DISMISSED',
  ) {
    return this.withLock(async () => {
      const store = await this.readStore();
      const alert = store.riskAlerts.find((r) => r.id === alertId);
      if (!alert) {
        throw new Error('NOT_FOUND');
      }
      alert.status = status;
      this.appendAudit(
        store,
        actor,
        'RISK_ALERT_UPDATED',
        'risk_alert',
        alert.id,
        correlationId,
        `Analyst marked risk alert ${alert.id} as ${status}`,
      );
      await this.writeStore(store);
      return alert;
    });
  }

  async updateBudgetLimit(
    actor: SessionUser,
    correlationId: string,
    budgetId: string,
    monthlyLimit: number,
  ) {
    return this.withLock(async () => {
      const store = await this.readStore();
      const budget = store.budgets.find((b) => b.id === budgetId);
      if (!budget) {
        throw new Error('NOT_FOUND');
      }
      budget.monthlyLimit = Number(monthlyLimit.toFixed(2));
      this.appendAudit(
        store,
        actor,
        'BUDGET_UPDATED',
        'budget',
        budget.id,
        correlationId,
        `Updated ${budget.category} budget limit to $${budget.monthlyLimit.toFixed(2)}`,
      );
      await this.writeStore(store);
      return budget;
    });
  }

  async createAiProposal(
    actor: SessionUser,
    correlationId: string,
    proposal: Omit<AiProposalRecord, 'id' | 'status' | 'requestedByRole' | 'createdAt'>,
  ): Promise<AiProposalRecord> {
    return this.withLock(async () => {
      const store = await this.readStore();
      const record: AiProposalRecord = {
        ...proposal,
        id: `prop-${crypto.randomBytes(4).toString('hex')}`,
        status: 'PENDING_APPROVAL',
        requestedByRole: actor.role,
        createdAt: new Date().toISOString(),
      };
      store.aiProposals.unshift(record);
      this.appendAudit(
        store,
        actor,
        'AI_ACTION_PROPOSED',
        'ai_proposal',
        record.id,
        correlationId,
        `AI proposed ${record.toolName} requiring human approval`,
      );
      await this.writeStore(store);
      return record;
    });
  }

  async decideAiProposal(
    actor: SessionUser,
    correlationId: string,
    proposalId: string,
    decision: 'APPROVED' | 'REJECTED',
  ): Promise<AiProposalRecord> {
    const store = await this.readStore();
    const proposal = store.aiProposals.find((p) => p.id === proposalId);
    if (!proposal) {
      throw new Error('NOT_FOUND');
    }
    if (proposal.status !== 'PENDING_APPROVAL') {
      throw new Error('INVALID_STATE');
    }

    if (decision === 'APPROVED') {
      if (proposal.toolName === 'propose_refund') {
        await this.refundPaymentIntent(
          actor,
          correlationId,
          proposal.arguments.intentId,
          proposal.arguments.reason,
        );
      } else if (proposal.toolName === 'propose_dispute_resolution') {
        await this.resolveDispute(
          actor,
          correlationId,
          proposal.arguments.disputeId,
          proposal.arguments.decision as 'RESOLVED_REFUNDED' | 'REJECTED',
          proposal.arguments.note,
        );
      }
    }

    return this.withLock(async () => {
      const fresh = await this.readStore();
      const target = fresh.aiProposals.find((p) => p.id === proposalId);
      if (!target) {
        throw new Error('NOT_FOUND');
      }
      target.status = decision;
      target.approvedBy = `${actor.fullName} (${actor.role})`;
      this.appendAudit(
        fresh,
        actor,
        `AI_PROPOSAL_${decision}`,
        'ai_proposal',
        target.id,
        correlationId,
        `${actor.fullName} ${decision.toLowerCase()} AI proposal ${target.id}`,
      );
      await this.writeStore(fresh);
      return target;
    });
  }
}
