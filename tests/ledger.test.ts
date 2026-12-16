import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {LedgerService} from '../server/services/ledgerService.ts';
import {DEMO_USERS} from '../server/utils/security.ts';

describe('FinCore Double-Entry Ledger & Transfer Consistency (Assessments 03, 07, 12, 15)', () => {
  let tmpDir = '';
  let service: LedgerService;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fincore-test-'));
    service = new LedgerService(tmpDir);
  });

  afterEach(async () => {
    await fs.rm(tmpDir, {recursive: true, force: true});
  });

  it('maintains balanced double-entry debits and credits across concurrent transfers', async () => {
    const actor = DEMO_USERS.finance_admin;
    const before = await service.getOverview(actor);
    expect(before.summary.ledgerBalanced).toBe(true);

    // Concurrent idempotent replay with same Idempotency-Key must only execute once
    const [res1, res2] = await Promise.all([
      service.transferFunds(actor, 'corr-1', {
        fromAccountId: 'acc-operating',
        toAccountId: 'acc-treasury',
        amount: 1000,
        idempotencyKey: 'idem-concurrent-001',
      }),
      service.transferFunds(actor, 'corr-2', {
        fromAccountId: 'acc-operating',
        toAccountId: 'acc-treasury',
        amount: 1000,
        idempotencyKey: 'idem-concurrent-001',
      }),
    ]);

    expect(res1.idempotentReplay || res2.idempotentReplay).toBe(true);

    const after = await service.getOverview(actor);
    expect(after.summary.ledgerBalanced).toBe(true);

    const operatingAfter = after.accounts.find((a) => a.id === 'acc-operating')!;
    expect(operatingAfter.balance).toBe(147920.5);
  });

  it('rejects transfers exceeding available balance without mutating ledger', async () => {
    const actor = DEMO_USERS.customer;
    await expect(
      service.transferFunds(actor, 'corr-overdraft', {
        fromAccountId: 'acc-customer-wallet',
        toAccountId: 'acc-operating',
        amount: 9999999,
      }),
    ).rejects.toThrow('INSUFFICIENT_FUNDS');

    const overview = await service.getOverview(actor);
    expect(overview.summary.ledgerBalanced).toBe(true);
  });

  it('verifies signed webhooks and deduplicates replays without double-crediting', async () => {
    const actor = DEMO_USERS.operations_analyst;
    const first = await service.simulateSignedWebhook(actor, 'corr-wh-1', {
      providerEventId: 'evt_test_replay_01',
      eventType: 'payment_intent.succeeded',
      amount: 500,
    });
    expect(first.deduplicated).toBe(false);

    const replay = await service.simulateSignedWebhook(actor, 'corr-wh-2', {
      providerEventId: 'evt_test_replay_01',
      eventType: 'payment_intent.succeeded',
      amount: 500,
    });
    expect(replay.deduplicated).toBe(true);
    expect(replay.event.duplicateHits).toBe(1);

    const overview = await service.getOverview(actor);
    expect(overview.summary.ledgerBalanced).toBe(true);
  });

  it('issues compensating double-entry refund on settled payment intent', async () => {
    const actor = DEMO_USERS.finance_admin;
    const {intent} = await service.createPaymentIntent(actor, 'corr-pi-1', {
      walletId: 'acc-operating',
      beneficiaryId: 'ben-02',
      amount: 1000,
      confirmImmediately: true,
    });
    expect(intent.status).toBe('SUCCEEDED');

    const refunded = await service.refundPaymentIntent(
      actor,
      'corr-pi-refund',
      intent.id,
      'Duplicate vendor billing',
    );
    expect(refunded.status).toBe('REFUNDED');

    const overview = await service.getOverview(actor);
    expect(overview.summary.ledgerBalanced).toBe(true);
  });
});
