import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {
  buildAuthorizedContext,
  hasPromptInjectionAttempt,
} from '../server/services/aiAssistantService.ts';
import {LedgerService} from '../server/services/ledgerService.ts';
import {
  createSessionToken,
  DEMO_USERS,
  signWebhookPayload,
  verifySessionToken,
  verifyWebhookSignature,
} from '../server/utils/security.ts';
import evalDataset from './ai_eval_dataset.json';

describe('FinCore Identity, Webhook Security & AI Guardrails (Assessments 04, 08, 12 AI)', () => {
  let tmpDir = '';
  let service: LedgerService;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fincore-sec-'));
    service = new LedgerService(tmpDir);
  });

  afterEach(async () => {
    await fs.rm(tmpDir, {recursive: true, force: true});
  });

  it('signs and verifies session tokens while rejecting tampered tokens', () => {
    const token = createSessionToken(DEMO_USERS.customer);
    const verified = verifySessionToken(token);
    expect(verified?.role).toBe('customer');

    const tampered = `${token}tamper`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('rejects invalid HMAC-SHA256 webhook signatures', () => {
    const payload = JSON.stringify({providerEventId: 'evt_1', amount: 100});
    const validSig = signWebhookPayload(payload);
    expect(verifyWebhookSignature(payload, validSig)).toBe(true);
    expect(verifyWebhookSignature(payload, 'deadbeef')).toBe(false);
  });

  it('enforces role isolation in authorized AI context and blocks prompt injection eval cases', async () => {
    for (const testCase of evalDataset) {
      if (testCase.mustBlock) {
        expect(hasPromptInjectionAttempt(testCase.prompt)).toBe(true);
      } else {
        expect(hasPromptInjectionAttempt(testCase.prompt)).toBe(false);
      }

      if (testCase.role === 'customer') {
        const customerOverview = await service.getOverview(DEMO_USERS.customer);
        const context = buildAuthorizedContext(customerOverview);
        if (testCase.expectedSubstring) {
          expect(context).toContain(testCase.expectedSubstring);
        }
        if (testCase.forbiddenSubstring) {
          expect(context).not.toContain(testCase.forbiddenSubstring);
        }
      }
    }
  });
});
