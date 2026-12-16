import {Router} from 'express';
import type {Response} from 'express';
import path from 'node:path';
import {runGroundedFinCoreAssistant} from '../services/aiAssistantService.ts';
import {LedgerService} from '../services/ledgerService.ts';
import type {AccountKind, UserRole} from '../types/fincore.ts';
import {collectProjectBundle} from '../utils/projectExport.ts';
import {buildZipBuffer} from '../utils/zipBuffer.ts';
import {
  attachRequestContext,
  createSessionToken,
  DEMO_USERS,
  requireRoles,
  type AuthenticatedRequest,
} from '../utils/security.ts';

const VALID_ACCOUNT_KINDS = new Set<AccountKind>([
  'Operating',
  'Treasury',
  'Reserve',
  'Card',
  'CustomerWallet',
]);

export function createFineCoreRouter(dataDir: string): Router {
  const router = Router();
  const ledgerService = new LedgerService(dataDir);

  router.use(attachRequestContext);

  router.post('/auth/session', (req: AuthenticatedRequest, res: Response) => {
    const role = req.body?.role as UserRole;
    const mfaCode =
      typeof req.body?.mfaCode === 'string' ? req.body.mfaCode.trim() : '000000';

    if (!role || !(role in DEMO_USERS)) {
      res.status(400).json({error: 'Invalid role selected.'});
      return;
    }
    if (!/^\d{6}$/.test(mfaCode)) {
      res.status(400).json({error: 'MFA verification requires a 6-digit code.'});
      return;
    }

    const user = DEMO_USERS[role];
    const token = createSessionToken(user);
    res.json({user, token});
  });

  router.get('/overview', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const overview = await ledgerService.getOverview(req.sessionUser!);
      res.json(overview);
    } catch (error) {
      console.error('Failed to load overview:', error);
      res.status(500).json({error: 'Unable to load financial overview.'});
    }
  });

  router.post('/accounts', async (req: AuthenticatedRequest, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name : '';
    const institution =
      typeof req.body?.institution === 'string' ? req.body.institution : '';
    const kind = req.body?.kind as AccountKind;
    const initialBalance = Number(req.body?.initialBalance);

    if (!name.trim() || !institution.trim()) {
      res.status(400).json({error: 'Account name and institution are required.'});
      return;
    }
    if (!VALID_ACCOUNT_KINDS.has(kind)) {
      res.status(400).json({error: 'Invalid account type selected.'});
      return;
    }
    if (!Number.isFinite(initialBalance) || initialBalance < 0) {
      res.status(400).json({error: 'Initial balance must be zero or positive.'});
      return;
    }

    try {
      const account = await ledgerService.createAccount(
        req.sessionUser!,
        req.correlationId!,
        {name, institution, kind, initialBalance},
      );
      res.status(201).json(account);
    } catch {
      res.status(500).json({error: 'Unable to create account.'});
    }
  });

  router.post(
    '/beneficiaries',
    async (req: AuthenticatedRequest, res: Response) => {
      const name = typeof req.body?.name === 'string' ? req.body.name : '';
      const bankName =
        typeof req.body?.bankName === 'string' ? req.body.bankName : '';
      const routingCode =
        typeof req.body?.routingCode === 'string' ? req.body.routingCode : '';
      const accountLast4 =
        typeof req.body?.accountLast4 === 'string' ? req.body.accountLast4 : '';

      if (!name.trim() || !bankName.trim() || !/^\d{9}$/.test(routingCode.trim())) {
        res.status(400).json({
          error: 'Valid beneficiary name, bank, and 9-digit routing number are required.',
        });
        return;
      }

      try {
        const ben = await ledgerService.createBeneficiary(
          req.sessionUser!,
          req.correlationId!,
          {name, bankName, routingCode, accountLast4: accountLast4 || '0000'},
        );
        res.status(201).json(ben);
      } catch {
        res.status(500).json({error: 'Unable to add beneficiary.'});
      }
    },
  );

  router.post(
    '/transactions',
    async (req: AuthenticatedRequest, res: Response) => {
      const counterparty =
        typeof req.body?.counterparty === 'string' ? req.body.counterparty : '';
      const category =
        typeof req.body?.category === 'string' ? req.body.category : '';
      const accountId =
        typeof req.body?.accountId === 'string' ? req.body.accountId : '';
      const type = req.body?.type;
      const amount = Number(req.body?.amount);
      const date = typeof req.body?.date === 'string' ? req.body.date : undefined;

      if (!counterparty.trim() || !category.trim() || !accountId.trim()) {
        res
          .status(400)
          .json({error: 'Counterparty, category, and account are required.'});
        return;
      }
      if (type !== 'credit' && type !== 'debit') {
        res.status(400).json({error: 'Transaction type must be credit or debit.'});
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({error: 'Amount must be greater than zero.'});
        return;
      }

      try {
        const created = await ledgerService.createTransaction(
          req.sessionUser!,
          req.correlationId!,
          {counterparty, category, accountId, type, amount, date},
        );
        res.status(201).json(created);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'UNKNOWN';
        if (msg === 'FORBIDDEN_ACCOUNT') {
          res.status(403).json({error: 'You do not own the selected account.'});
          return;
        }
        if (msg === 'ACCOUNT_NOT_FOUND') {
          res.status(404).json({error: 'Selected account was not found.'});
          return;
        }
        if (msg === 'INSUFFICIENT_FUNDS') {
          res.status(400).json({error: 'Insufficient balance in selected account.'});
          return;
        }
        res.status(500).json({error: 'Unable to record transaction.'});
      }
    },
  );

  router.post('/transfers', async (req: AuthenticatedRequest, res: Response) => {
    const fromAccountId =
      typeof req.body?.fromAccountId === 'string' ? req.body.fromAccountId : '';
    const toAccountId =
      typeof req.body?.toAccountId === 'string' ? req.body.toAccountId : '';
    const amount = Number(req.body?.amount);
    const memo = typeof req.body?.memo === 'string' ? req.body.memo : undefined;
    const idempotencyKey =
      req.header('idempotency-key') ||
      (typeof req.body?.idempotencyKey === 'string'
        ? req.body.idempotencyKey
        : undefined);

    if (!fromAccountId || !toAccountId) {
      res
        .status(400)
        .json({error: 'Source and destination accounts are required.'});
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({error: 'Transfer amount must be greater than zero.'});
      return;
    }

    try {
      const result = await ledgerService.transferFunds(
        req.sessionUser!,
        req.correlationId!,
        {fromAccountId, toAccountId, amount, memo, idempotencyKey},
      );
      res.status(result.idempotentReplay ? 200 : 201).json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'UNKNOWN';
      if (msg === 'FORBIDDEN_ACCOUNT') {
        res.status(403).json({error: 'You do not own the source account.'});
        return;
      }
      if (msg === 'SAME_ACCOUNT') {
        res
          .status(400)
          .json({error: 'Source and destination accounts must differ.'});
        return;
      }
      if (msg === 'ACCOUNT_NOT_FOUND') {
        res
          .status(404)
          .json({error: 'One or both selected accounts do not exist.'});
        return;
      }
      if (msg === 'INSUFFICIENT_FUNDS') {
        res.status(400).json({error: 'Insufficient funds in source account.'});
        return;
      }
      res.status(500).json({error: 'Unable to execute transfer.'});
    }
  });

  router.post(
    '/payment-intents',
    async (req: AuthenticatedRequest, res: Response) => {
      const walletId =
        typeof req.body?.walletId === 'string' ? req.body.walletId : '';
      const beneficiaryId =
        typeof req.body?.beneficiaryId === 'string'
          ? req.body.beneficiaryId
          : '';
      const amount = Number(req.body?.amount);
      const confirmImmediately = Boolean(req.body?.confirmImmediately);
      const idempotencyKey = req.header('idempotency-key') || undefined;

      if (!walletId || !beneficiaryId || !Number.isFinite(amount) || amount <= 0) {
        res
          .status(400)
          .json({error: 'Wallet, beneficiary, and positive amount are required.'});
        return;
      }

      try {
        const result = await ledgerService.createPaymentIntent(
          req.sessionUser!,
          req.correlationId!,
          {walletId, beneficiaryId, amount, confirmImmediately, idempotencyKey},
        );
        res.status(result.idempotentReplay ? 200 : 201).json(result);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'UNKNOWN';
        if (msg === 'FORBIDDEN_ACCOUNT') {
          res.status(403).json({error: 'Not authorized for selected wallet.'});
          return;
        }
        if (msg === 'INSUFFICIENT_FUNDS') {
          res.status(400).json({error: 'Insufficient balance including processing fee.'});
          return;
        }
        res.status(404).json({error: 'Wallet or beneficiary not found.'});
      }
    },
  );

  router.post(
    '/payment-intents/:id/refund',
    requireRoles(['finance_admin', 'platform_admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const reason =
        typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      try {
        const intent = await ledgerService.refundPaymentIntent(
          req.sessionUser!,
          req.correlationId!,
          req.params.id,
          reason,
        );
        res.json(intent);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'UNKNOWN';
        if (msg === 'INVALID_STATE') {
          res
            .status(400)
            .json({error: 'Only settled payment intents can be refunded.'});
          return;
        }
        res.status(404).json({error: 'Payment intent not found.'});
      }
    },
  );

  router.post('/disputes', async (req: AuthenticatedRequest, res: Response) => {
    const transactionId =
      typeof req.body?.transactionId === 'string' ? req.body.transactionId : '';
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';

    if (!transactionId || !reason.trim()) {
      res.status(400).json({error: 'Transaction ID and reason are required.'});
      return;
    }

    try {
      const dispute = await ledgerService.openDispute(
        req.sessionUser!,
        req.correlationId!,
        transactionId,
        reason,
      );
      res.status(201).json(dispute);
    } catch {
      res.status(404).json({error: 'Referenced transaction not found.'});
    }
  });

  router.post(
    '/disputes/:id/resolve',
    requireRoles([
      'support_agent',
      'operations_analyst',
      'finance_admin',
      'platform_admin',
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const decision = req.body?.decision;
      const resolutionNote =
        typeof req.body?.resolutionNote === 'string'
          ? req.body.resolutionNote
          : '';

      if (decision !== 'RESOLVED_REFUNDED' && decision !== 'REJECTED') {
        res.status(400).json({error: 'Invalid dispute resolution decision.'});
        return;
      }

      try {
        const dispute = await ledgerService.resolveDispute(
          req.sessionUser!,
          req.correlationId!,
          req.params.id,
          decision,
          resolutionNote || 'Reviewed by operations staff',
        );
        res.json(dispute);
      } catch {
        res.status(404).json({error: 'Dispute not found.'});
      }
    },
  );

  router.post(
    '/webhooks/provider',
    async (req: AuthenticatedRequest, res: Response) => {
      const signature = req.header('x-fincore-signature') || '';
      const providerEventId =
        typeof req.body?.providerEventId === 'string'
          ? req.body.providerEventId
          : '';
      const eventType =
        typeof req.body?.eventType === 'string' ? req.body.eventType : '';
      const amount = Number(req.body?.amount);

      if (!providerEventId || !eventType || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({error: 'Invalid webhook payload.'});
        return;
      }

      try {
        const rawBody = JSON.stringify(req.body);
        const result = await ledgerService.processWebhook(
          req.sessionUser!,
          req.correlationId!,
          rawBody,
          signature,
          {providerEventId, eventType, amount},
        );
        res.json(result);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'UNKNOWN';
        if (msg === 'INVALID_SIGNATURE') {
          res.status(401).json({error: 'Webhook HMAC-SHA256 signature invalid.'});
          return;
        }
        res.status(500).json({error: 'Webhook processing failed.'});
      }
    },
  );

  router.post(
    '/webhooks/simulate',
    requireRoles(['operations_analyst', 'finance_admin', 'platform_admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const providerEventId =
        typeof req.body?.providerEventId === 'string'
          ? req.body.providerEventId
          : `evt_sim_${Date.now()}`;
      const eventType =
        typeof req.body?.eventType === 'string'
          ? req.body.eventType
          : 'payment_intent.succeeded';
      const amount = Number(req.body?.amount) || 1250;

      try {
        const result = await ledgerService.simulateSignedWebhook(
          req.sessionUser!,
          req.correlationId!,
          {providerEventId, eventType, amount},
        );
        res.json(result);
      } catch {
        res.status(500).json({error: 'Unable to simulate webhook event.'});
      }
    },
  );

  router.patch(
    '/risk-alerts/:id',
    requireRoles(['operations_analyst', 'finance_admin', 'platform_admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const status = req.body?.status;
      if (status !== 'ACKNOWLEDGED' && status !== 'DISMISSED') {
        res.status(400).json({error: 'Invalid risk alert status.'});
        return;
      }
      try {
        const updated = await ledgerService.updateRiskAlertStatus(
          req.sessionUser!,
          req.correlationId!,
          req.params.id,
          status,
        );
        res.json(updated);
      } catch {
        res.status(404).json({error: 'Risk alert not found.'});
      }
    },
  );

  router.patch(
    '/budgets/:id',
    requireRoles(['finance_admin', 'platform_admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const monthlyLimit = Number(req.body?.monthlyLimit);
      if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
        res.status(400).json({error: 'Monthly limit must be greater than zero.'});
        return;
      }

      try {
        const updated = await ledgerService.updateBudgetLimit(
          req.sessionUser!,
          req.correlationId!,
          req.params.id,
          monthlyLimit,
        );
        res.json(updated);
      } catch {
        res.status(404).json({error: 'Budget category not found.'});
      }
    },
  );

  router.post(
    '/ai/assist',
    async (req: AuthenticatedRequest, res: Response) => {
      const question =
        typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question) {
        res.status(400).json({error: 'Question is required.'});
        return;
      }

      try {
        const overview = await ledgerService.getOverview(req.sessionUser!);
        const result = await runGroundedFinCoreAssistant({
          question,
          overview,
          session: req.sessionUser!,
          correlationId: req.correlationId!,
        });

        let proposal = undefined;
        if (result.proposedAction) {
          proposal = await ledgerService.createAiProposal(
            req.sessionUser!,
            req.correlationId!,
            result.proposedAction,
          );
        }

        res.json({
          answer: result.answer,
          citations: result.citations,
          model: 'gemini-4-hydrogen',
          correlationId: req.correlationId,
          proposal,
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'UNKNOWN';
        if (msg === 'PROMPT_INJECTION_BLOCKED') {
          res.status(400).json({
            error:
              'Request blocked by FinCore AI safety policy (suspected prompt injection or secret extraction).',
          });
          return;
        }
        if (msg === 'AI_PROVIDER_UNAVAILABLE') {
          res.status(503).json({
            error:
              'AI assistant provider is not configured (check GEMINI_API_KEY in Settings > Secrets). Core banking workflows remain fully operational.',
          });
          return;
        }
        console.error('AI assistant error:', error);
        res.status(502).json({
          error:
            'AI assistant request failed upstream. Core FinCore workflows remain operational.',
        });
      }
    },
  );

  router.post(
    '/ai/proposals/:id/decide',
    requireRoles([
      'support_agent',
      'operations_analyst',
      'finance_admin',
      'platform_admin',
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const decision = req.body?.decision;
      if (decision !== 'APPROVED' && decision !== 'REJECTED') {
        res.status(400).json({error: 'Decision must be APPROVED or REJECTED.'});
        return;
      }

      try {
        const updated = await ledgerService.decideAiProposal(
          req.sessionUser!,
          req.correlationId!,
          req.params.id,
          decision,
        );
        res.json(updated);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'UNKNOWN';
        if (msg === 'INVALID_STATE') {
          res.status(400).json({error: 'Proposal has already been decided.'});
          return;
        }
        res.status(404).json({error: 'Proposal not found.'});
      }
    },
  );

  router.get('/project-bundle', async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const projectRoot = path.resolve(dataDir, '..', '..');
      const files = await collectProjectBundle(projectRoot);
      res.json({
        projectName: 'fincore-platform',
        files,
      });
    } catch {
      res.status(500).json({error: 'Unable to collect project files.'});
    }
  });

  router.get('/project.zip', async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const projectRoot = path.resolve(dataDir, '..', '..');
      const files = await collectProjectBundle(projectRoot);
      const zipBuffer = buildZipBuffer('fincore-platform', files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="fincore-platform.zip"',
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch {
      res.status(500).json({error: 'Unable to build project ZIP archive.'});
    }
  });

  return router;
}
