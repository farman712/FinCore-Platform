import express from 'express';
import fs from 'node:fs/promises';
import type {Server} from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createFineCoreRouter} from '../server/routes/fincore.ts';
import {signWebhookPayload} from '../server/utils/security.ts';

describe('FinCore HTTP REST API Integration Tests (Assessment 02, 04, 08)', () => {
  let tmpDir = '';
  let server: Server;
  let baseUrl = '';

  beforeAll(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fincore-http-'));
    const dataDir = path.join(tmpDir, 'server', 'data');
    await fs.mkdir(dataDir, {recursive: true});

    const app = express();
    app.use(express.json());
    app.use('/api/fincore', createFineCoreRouter(dataDir));

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr !== 'string') {
          baseUrl = `http://127.0.0.1:${addr.port}/api/fincore`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await fs.rm(tmpDir, {recursive: true, force: true});
  });

  it('returns overview with correlation ID and enforces customer RBAC boundaries', async () => {
    const authRes = await fetch(`${baseUrl}/auth/session`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({role: 'customer', mfaCode: '123456'}),
    });
    expect(authRes.status).toBe(200);
    const {token} = (await authRes.json()) as {token: string};

    const ovRes = await fetch(`${baseUrl}/overview`, {
      headers: {Authorization: `Bearer ${token}`},
    });
    expect(ovRes.status).toBe(200);
    expect(ovRes.headers.get('x-correlation-id')).toBeTruthy();
    const ov = (await ovRes.json()) as {accounts: Array<{id: string}>};
    expect(ov.accounts.every((a) => a.id === 'acc-customer-wallet')).toBe(true);

    const forbiddenRefund = await fetch(`${baseUrl}/payment-intents/pi-9001/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({reason: 'Unauthorized test'}),
    });
    expect(forbiddenRefund.status).toBe(403);
  });

  it('rejects unsigned webhooks with 401 and deduplicates signed replays', async () => {
    const payload = JSON.stringify({
      providerEventId: 'evt_http_001',
      eventType: 'payment_intent.succeeded',
      amount: 750,
    });

    const badRes = await fetch(`${baseUrl}/webhooks/provider`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fincore-signature': 'invalid_sig',
      },
      body: payload,
    });
    expect(badRes.status).toBe(401);

    const sig = signWebhookPayload(payload);
    const goodRes = await fetch(`${baseUrl}/webhooks/provider`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fincore-signature': sig,
      },
      body: payload,
    });
    expect(goodRes.status).toBe(200);
    const first = (await goodRes.json()) as {deduplicated: boolean};
    expect(first.deduplicated).toBe(false);

    const replayRes = await fetch(`${baseUrl}/webhooks/provider`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fincore-signature': sig,
      },
      body: payload,
    });
    const second = (await replayRes.json()) as {deduplicated: boolean};
    expect(second.deduplicated).toBe(true);
  });

  it('supports Idempotency-Key replay on POST /transfers', async () => {
    const key = 'http-idem-100';
    const first = await fetch(`${baseUrl}/transfers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        fromAccountId: 'acc-operating',
        toAccountId: 'acc-treasury',
        amount: 300,
      }),
    });
    expect(first.status).toBe(201);

    const second = await fetch(`${baseUrl}/transfers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        fromAccountId: 'acc-operating',
        toAccountId: 'acc-treasury',
        amount: 300,
      }),
    });
    expect(second.status).toBe(200);
    const body = (await second.json()) as {idempotentReplay: boolean};
    expect(body.idempotentReplay).toBe(true);
  });
});
