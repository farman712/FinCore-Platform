# FinCore — Digital Wallet, Ledger & Payment Processing Platform

A modular, VS Code-ready full-stack FinTech platform implementing simulated digital wallets, an immutable double-entry ledger, idempotent transfers, beneficiaries, payment intents, refunds/reversals, disputes, HMAC-signed webhook reconciliation, risk analytics, RBAC, and a grounded AI operations copilot.

> **Simulation Notice**: All accounts, wallets, balances, and payment events are synthetic sandbox records. No real funds or banking credentials are used.

## Quick Start in VS Code

1. **Open the folder in VS Code**
   ```bash
   code .
   ```
2. **Install Node dependencies & run locally**
   ```bash
   cp .env.example .env
   npm install
   npm run dev
   ```
   Or press `F5` in VS Code and choose **Launch Full-Stack Dev Server**.
3. **Run the automated Node/TypeScript test suite**
   ```bash
   npm test
   npm run lint
   ```
4. **Run the Python FastAPI Analytics service & `pytest` suite**
   ```bash
   cd services/python-analytics
   pip install -r requirements.txt
   pytest -v
   uvicorn app.main:app --port 8001 --reload
   ```
5. **Run the full containerized stack (PostgreSQL pgvector + Redis + Python + Express)**
   ```bash
   docker compose up --build
   ```

## Repository Structure

```text
.
├── .github/workflows/ci.yml      # GitHub Actions CI pipeline (lint, vitest, pytest, secret & Docker checks)
├── .vscode/                      # VS Code settings, recommended extensions, tasks, and launch configs
├── db/migrations/                # PostgreSQL 16 + pgvector SQL schemas (double-entry ledger & RAG chunks)
├── docs/                         # OpenAPI 3.1 contract, Postman collection, and ARCHITECTURE.md runbook
├── prompts/                      # Versioned AI assistant prompts and human-approved tool schemas
├── server/                       # Express REST API (RBAC, LedgerService, HMAC webhooks, Gemini AI copilot)
├── services/python-analytics/    # Python 3 + FastAPI + Decimal math & risk scoring + pytest suite
├── src/                          # React 19 + TypeScript + Tailwind CSS v4 frontend
├── tests/                        # Vitest integration tests & AI golden evaluation dataset
├── Dockerfile                    # Non-root production Node container
├── docker-compose.yml            # Multi-service stack (Postgres pgvector, Redis, Python, Express+React)
└── server.ts                     # Express + Vite server entry point (port 3000)
```

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express + Vite dev server on port `3000` |
| `npm test` | Runs Vitest ledger, RBAC, webhook, and AI safety tests |
| `npm run lint` | Runs `tsc --noEmit` static TypeScript verification |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm run start` | Runs the production Node server on port `3000` |
