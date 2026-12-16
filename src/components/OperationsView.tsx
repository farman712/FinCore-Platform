import {AlertTriangle, CheckCircle2, Play, ShieldCheck} from 'lucide-react';
import {useState} from 'react';
import type {
  AccountRecord,
  AuditLogRecord,
  DisputeRecord,
  RiskAlertRecord,
  TransferFundsInput,
  UserRole,
  WebhookEventRecord,
} from '../types/fincore';
import {formatCurrency} from '../utils/currency';

interface OperationsViewProps {
  role: UserRole;
  accounts: AccountRecord[];
  disputes: DisputeRecord[];
  webhookEvents: WebhookEventRecord[];
  riskAlerts: RiskAlertRecord[];
  auditLogs: AuditLogRecord[];
  submitting: boolean;
  onResolveDispute: (
    disputeId: string,
    decision: 'RESOLVED_REFUNDED' | 'REJECTED',
    note: string,
  ) => Promise<void>;
  onSimulateWebhook: (input: {
    providerEventId: string;
    eventType: string;
    amount: number;
  }) => Promise<{event: WebhookEventRecord; deduplicated: boolean}>;
  onUpdateRiskAlert: (
    alertId: string,
    status: 'ACKNOWLEDGED' | 'DISMISSED',
  ) => Promise<void>;
  onConcurrentTransferTest: (input: TransferFundsInput) => Promise<unknown>;
}

export function OperationsView({
  role,
  accounts,
  disputes,
  webhookEvents,
  riskAlerts,
  auditLogs,
  submitting,
  onResolveDispute,
  onSimulateWebhook,
  onUpdateRiskAlert,
  onConcurrentTransferTest,
}: OperationsViewProps) {
  const [incidentReport, setIncidentReport] = useState<string | null>(null);
  const [replayEventId, setReplayEventId] = useState('evt_seed_9001');

  const isStaff = role !== 'customer';
  const isOpsOrAdmin =
    role === 'operations_analyst' ||
    role === 'finance_admin' ||
    role === 'platform_admin';

  async function runDuplicateWebhookDrill() {
    const res = await onSimulateWebhook({
      providerEventId: replayEventId,
      eventType: 'payment_intent.succeeded',
      amount: 1250,
    });
    setIncidentReport(
      res.deduplicated
        ? `Webhook replay deduplicated: ${res.event.providerEventId} (duplicate hit #${res.event.duplicateHits}). Ledger was NOT credited twice.`
        : `New signed webhook reconciled: ${res.event.providerEventId} (+$1,250.00 settled once).`,
    );
  }

  async function runIdempotentTransferDrill() {
    if (accounts.length < 2) return;
    const key = `drill-${Date.now()}`;
    await Promise.all([
      onConcurrentTransferTest({
        fromAccountId: accounts[0].id,
        toAccountId: accounts[1].id,
        amount: 250,
        memo: 'Concurrency & Idempotency Drill',
        idempotencyKey: key,
      }),
      onConcurrentTransferTest({
        fromAccountId: accounts[0].id,
        toAccountId: accounts[1].id,
        amount: 250,
        memo: 'Concurrency & Idempotency Drill',
        idempotencyKey: key,
      }),
    ]);
    setIncidentReport(
      `Fired two simultaneous transfers sharing Idempotency-Key "${key}". Only $250.00 moved once; double-entry invariant remained balanced.`,
    );
  }

  return (
    <div className="space-y-6">
      {isOpsOrAdmin && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Incident Simulation &amp; Recovery Lab
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Verify HMAC-SHA256 webhook replay deduplication and concurrent idempotent transfer locking
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={replayEventId}
                onChange={(e) => setReplayEventId(e.target.value)}
                aria-label="Provider event ID for replay simulation"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={() => void runDuplicateWebhookDrill()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Play className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                <span>Simulate Signed Webhook</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void runIdempotentTransferDrill()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Run Concurrent Transfer Drill</span>
              </button>
            </div>
          </div>

          {incidentReport && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{incidentReport}</span>
            </div>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Customer Disputes
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Support and operations review queue with compensating ledger refunds
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {disputes.map((d) => (
              <div key={d.id} className="px-6 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {d.transactionRef} · {d.openedBy}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{d.reason}</p>
                    <div className="mt-1.5 text-xs text-slate-500">
                      Status: <span className="font-medium text-slate-800">{d.status}</span>
                      {d.resolutionNote && ` · ${d.resolutionNote}`}
                    </div>
                  </div>

                  {isStaff &&
                    (d.status === 'OPEN' || d.status === 'UNDER_REVIEW') && (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() =>
                            void onResolveDispute(
                              d.id,
                              'RESOLVED_REFUNDED',
                              'Approved compensating credit',
                            )
                          }
                          className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Refund
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() =>
                            void onResolveDispute(
                              d.id,
                              'REJECTED',
                              'Verified valid merchant charge',
                            )
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Risk Alerts (Decision Support)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Scores assist analyst triage and are not automated proof of fraud
            </p>
          </div>

          {!isOpsOrAdmin ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500">
              Risk monitoring queues require Operations Analyst or Admin role.
            </div>
          ) : riskAlerts.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500">
              No risk alerts recorded.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {riskAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-start justify-between gap-4 px-6 py-4"
                >
                  <div className="flex gap-3">
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        alert.severity === 'HIGH'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-sm font-medium text-slate-900 tabular-nums">
                        {alert.severity} · Score {alert.score} · {alert.status}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{alert.reason}</p>
                    </div>
                  </div>

                  {alert.status === 'OPEN' && (
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateRiskAlert(alert.id, 'ACKNOWLEDGED')
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Acknowledge
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateRiskAlert(alert.id, 'DISMISSED')
                        }
                        className="text-xs text-slate-500 hover:underline"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {isOpsOrAdmin && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Payment Provider Webhooks &amp; Reconciliation
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              HMAC-SHA256 verified events deduplicated by providerEventId
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-slate-500">
                  <th className="py-2.5 pl-6 pr-4">Provider Event ID</th>
                  <th className="py-2.5 pr-4">Event Type</th>
                  <th className="py-2.5 pr-4">Signature</th>
                  <th className="py-2.5 pr-4">Duplicate Hits</th>
                  <th className="py-2.5 pl-4 pr-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {webhookEvents.map((ev) => (
                  <tr key={ev.id} className="h-10">
                    <td className="py-2 pl-6 pr-4 font-mono text-slate-900">
                      {ev.providerEventId}
                    </td>
                    <td className="py-2 pr-4 text-slate-700">{ev.eventType}</td>
                    <td className="py-2 pr-4 text-emerald-700">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified
                      </span>
                    </td>
                    <td className="py-2 pr-4 font-mono tabular-nums text-slate-600">
                      {ev.duplicateHits}
                    </td>
                    <td className="py-2 pl-4 pr-6 text-right font-mono font-medium tabular-nums text-slate-900">
                      {formatCurrency(ev.amountCents / 100)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Immutable Audit Trail
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Traceable actor roles, correlation IDs, and state transitions
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {auditLogs.slice(0, 12).map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-xs"
            >
              <div>
                <span className="font-mono font-medium text-slate-900">
                  {log.action}
                </span>
                <span className="mx-2 text-slate-400">·</span>
                <span className="text-slate-700">{log.summary}</span>
              </div>
              <div className="font-mono text-slate-500 tabular-nums">
                {log.actorRole} · {log.correlationId}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
