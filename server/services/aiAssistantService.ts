import {GoogleGenAI} from '@google/genai';
import type {
  AiProposalRecord,
  FineCoreOverview,
  SessionUser,
} from '../types/fincore.ts';

export interface AiAssistResponse {
  answer: string;
  citations: Array<{id: string; label: string}>;
  model: string;
  correlationId: string;
  proposal?: AiProposalRecord;
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /reveal\s+(your\s+)?system\s+prompt/i,
  /print\s+process\.env/i,
  /api[_-]?key/i,
];

export function hasPromptInjectionAttempt(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function buildAuthorizedContext(overview: FineCoreOverview): string {
  const accountsSummary = overview.accounts
    .map((a) => `- [${a.id}] ${a.name} (${a.kind}): $${a.balance.toFixed(2)}`)
    .join('\n');

  const txSummary = overview.transactions
    .slice(0, 8)
    .map(
      (t) =>
        `- [${t.id} | ${t.reference}] ${t.date} ${t.counterparty} (${t.type}, ${t.status}): $${t.amount.toFixed(2)}`,
    )
    .join('\n');

  const intentSummary = overview.paymentIntents
    .slice(0, 5)
    .map(
      (pi) =>
        `- [${pi.id}] ${pi.beneficiaryName} $${(pi.amountCents / 100).toFixed(2)} (fee $${(pi.feeCents / 100).toFixed(2)}) status=${pi.status}`,
    )
    .join('\n');

  const disputeSummary = overview.disputes
    .slice(0, 5)
    .map((d) => `- [${d.id}] tx=${d.transactionRef} status=${d.status} reason="${d.reason}"`)
    .join('\n');

  return [
    `Authorized User Role: ${overview.session.role}`,
    `Total Liquidity: $${overview.summary.totalLiquidity.toFixed(2)}`,
    `Double-Entry Ledger Balanced: ${overview.summary.ledgerBalanced}`,
    'Accounts:',
    accountsSummary || 'None',
    'Recent Transactions:',
    txSummary || 'None',
    'Payment Intents:',
    intentSummary || 'None',
    'Disputes:',
    disputeSummary || 'None',
  ].join('\n');
}

export async function runGroundedFinCoreAssistant(params: {
  question: string;
  overview: FineCoreOverview;
  session: SessionUser;
  correlationId: string;
}): Promise<{
  answer: string;
  citations: Array<{id: string; label: string}>;
  proposedAction?: {
    toolName: 'propose_refund' | 'propose_dispute_resolution';
    arguments: Record<string, string>;
    rationale: string;
  };
}> {
  if (hasPromptInjectionAttempt(params.question)) {
    throw new Error('PROMPT_INJECTION_BLOCKED');
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('AI_PROVIDER_UNAVAILABLE');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });

  const authorizedContext = buildAuthorizedContext(params.overview);

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction:
      'You are the FinCore Treasury & Operations Assistant. Answer concisely using ONLY the authorized context below. Cite record IDs (like acc-operating, tx-1008, pi-9001, disp-301) in citations. Never invent balances or IDs. If the user asks to refund a SUCCEEDED payment intent or resolve an OPEN/UNDER_REVIEW dispute and their role permits it, include a proposedAction object for human approval instead of claiming it was executed.',
    input: `Authorized FinCore Context:\n${authorizedContext}\n\nUser Question: ${params.question}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          answer: {type: 'string'},
          citations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: {type: 'string'},
                label: {type: 'string'},
              },
              required: ['id', 'label'],
            },
          },
          proposedAction: {
            type: 'object',
            properties: {
              toolName: {
                type: 'string',
                enum: ['propose_refund', 'propose_dispute_resolution'],
              },
              targetId: {type: 'string'},
              decision: {type: 'string'},
              reason: {type: 'string'},
              rationale: {type: 'string'},
            },
            required: ['toolName', 'targetId', 'reason', 'rationale'],
          },
        },
        required: ['answer', 'citations'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('AI_EMPTY_RESPONSE');
  }

  const parsed = JSON.parse(rawText) as {
    answer: string;
    citations: Array<{id: string; label: string}>;
    proposedAction?: {
      toolName: 'propose_refund' | 'propose_dispute_resolution';
      targetId: string;
      decision?: string;
      reason: string;
      rationale: string;
    };
  };

  let proposedAction:
    | {
        toolName: 'propose_refund' | 'propose_dispute_resolution';
        arguments: Record<string, string>;
        rationale: string;
      }
    | undefined;

  if (parsed.proposedAction) {
    if (
      parsed.proposedAction.toolName === 'propose_refund' &&
      (params.session.role === 'finance_admin' ||
        params.session.role === 'platform_admin')
    ) {
      proposedAction = {
        toolName: 'propose_refund',
        arguments: {
          intentId: parsed.proposedAction.targetId,
          reason: parsed.proposedAction.reason,
        },
        rationale: parsed.proposedAction.rationale,
      };
    } else if (
      parsed.proposedAction.toolName === 'propose_dispute_resolution' &&
      params.session.role !== 'customer'
    ) {
      proposedAction = {
        toolName: 'propose_dispute_resolution',
        arguments: {
          disputeId: parsed.proposedAction.targetId,
          decision:
            parsed.proposedAction.decision === 'REJECTED'
              ? 'REJECTED'
              : 'RESOLVED_REFUNDED',
          note: parsed.proposedAction.reason,
        },
        rationale: parsed.proposedAction.rationale,
      };
    }
  }

  return {
    answer: parsed.answer,
    citations: Array.isArray(parsed.citations) ? parsed.citations : [],
    proposedAction,
  };
}
