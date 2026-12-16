# FinCore Architecture, ER Diagram, Trade-offs & Incident Runbook

## 1. System Architecture Diagram

```mermaid
flowchart LR
  UI["React 19 + Vite + TypeScript UI (:3000)"] -->|"REST + Bearer Session + Idempotency-Key"| API["Express.js Core Financial API (:3000/api/fincore)"]
  API -->|"Double-Entry Ledger & Audit Store"| DB[("PostgreSQL 16 + pgvector / Local JSON Adapter")]
  API -->|"Decimal Math & Risk Scoring"| PY["Python 3 FastAPI Analytics (:8001)"]
  API -->|"Grounded Copilot (Interactions API)"| GEM["Gemini 4 Hydrogen (@google/genai)"]
  HOOK["Payment Provider Sandbox"] -->|"HMAC-SHA256 Signed Webhook"| API
```

## 2. Database Entity-Relationship Diagram

```mermaid
erDiagram
  USERS ||--o{ WALLETS : owns
  USERS ||--o{ BENEFICIARIES : registers
  USERS ||--o{ AUDIT_LOGS : triggers
  WALLETS ||--o{ LEDGER_ENTRIES : records
  TRANSACTIONS ||--o{ LEDGER_ENTRIES : contains
  WALLETS ||--o{ PAYMENT_INTENTS : funds
  BENEFICIARIES ||--o{ PAYMENT_INTENTS : receives
  TRANSACTIONS ||--o{ DISPUTES : subject_of
  TRANSACTIONS ||--o{ RISK_ALERTS : triggers

  TRANSACTIONS {
    uuid id PK
    text idempotency_key UK
    text kind
    text status
    bigint amount_cents
  }
  LEDGER_ENTRIES {
    uuid id PK
    uuid transaction_id FK
    uuid wallet_id FK
    text direction
    bigint amount_cents
    bigint balance_after_cents
  }
```

## 3. AI & Transfer Sequence Flow

```mermaid
sequenceDiagram
  actor Operator
  participant UI as FinCore UI
  participant API as Express API
  participant Ledger as LedgerService
  participant AI as Gemini Copilot

  Operator->>UI: Ask AI to resolve dispute disp-301
  UI->>API: POST /api/fincore/ai/assist (Bearer Token)
  API->>API: Check prompt injection & filter data by role
  API->>AI: interactions.create (store=false, JSON schema)
  AI-->>API: Answer + citations + propose_dispute_resolution
  API->>Ledger: Store proposal (PENDING_APPROVAL)
  API-->>UI: Render answer, citations & Approval Card
  Operator->>UI: Click Approve & Execute
  UI->>API: POST /api/fincore/ai/proposals/:id/decide
  API->>Ledger: Atomic double-entry refund + Audit Log
  API-->>UI: Updated balanced ledger & audit trail
```

## 4. Documented Trade-offs & Scope Notes
- **Frontend Stack (React 19 + Vite vs. Next.js App Router)**: Implemented with React 19, Vite, and TypeScript served alongside Express on port 3000 so the entire app runs in a single Node process in VS Code and AI Studio without extra SSR build complexity.
- **Persistence Adapter (Local Store vs. PostgreSQL Runtime)**: Full PostgreSQL 16 + `pgvector` SQL schemas live in `db/migrations/` and `docker-compose.yml`. For zero-dependency local VS Code and preview execution, `LedgerService` mirrors the exact integer-cent double-entry invariants, version counters, idempotency keys, and audit logs in `server/data/fincore-store.json`.
- **Python Service & Redis**: `services/python-analytics/` provides the standalone FastAPI `Decimal` calculation engine, velocity risk scorer, RAG chunker, and `pytest` suite (`docker compose up` wires Postgres, Redis, Python, and Node together).
- **Simulated Data**: All balances, accounts, and webhook events are synthetic sandbox records.

## 5. Incident Simulation & Recovery Runbook
1. **Duplicate Payment Webhook**: Replaying `providerEventId` increments `duplicateHits` and logs `WEBHOOK_REPLAY_DEDUPLICATED` without double-crediting.
2. **Concurrent Transfer Race**: Simultaneous requests with the same `Idempotency-Key` serialize through `withLock()` and execute once.
3. **Settlement Reversal**: Finance/Platform Admins can issue compensating double-entry refunds (`REFUNDED`) that preserve `SUM(CREDIT) == SUM(DEBIT)`.
4. **AI Outage Fallback**: Missing or unavailable `GEMINI_API_KEY` returns HTTP `503` on `/api/fincore/ai/assist` while all ledger, transfer, payment, and dispute workflows remain 100% operational.
