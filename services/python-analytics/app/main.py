"""FinCore FastAPI Analytics, Decimal Calculation & Retrieval Service."""

from decimal import Decimal
from typing import List
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from app.calculations import (
    calculate_daily_accrued_interest,
    calculate_processing_fee,
    reconcile_settlement_totals,
)
from app.risk_engine import TransactionSample, evaluate_transaction_risk

app = FastAPI(title="FinCore Python Analytics Service", version="1.0.0")


class FeeRequest(BaseModel):
    amount: Decimal = Field(..., ge=0)
    rate_bps: int = Field(default=150, ge=0)


class InterestRequest(BaseModel):
    principal: Decimal = Field(..., ge=0)
    annual_rate_pct: Decimal = Field(..., ge=0)
    days: int = Field(..., ge=0)


class ReconcileRequest(BaseModel):
    ledger_amounts: List[str]
    provider_amounts: List[str]


class RiskRequest(BaseModel):
    samples: List[TransactionSample]


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "fincore-python-analytics"}


@app.get("/ready")
def ready() -> dict:
    return {"ready": True}


@app.post("/v1/calculations/fee")
def compute_fee(req: FeeRequest) -> dict:
    try:
        fee = calculate_processing_fee(req.amount, req.rate_bps)
        return {"amount": str(req.amount), "fee": str(fee)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/v1/calculations/interest")
def compute_interest(req: InterestRequest) -> dict:
    try:
        interest = calculate_daily_accrued_interest(req.principal, req.annual_rate_pct, req.days)
        return {"interest": str(interest)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/v1/calculations/reconcile")
def reconcile(req: ReconcileRequest) -> dict:
    return reconcile_settlement_totals(req.ledger_amounts, req.provider_amounts)


@app.post("/v1/risk/score")
def risk_score(req: RiskRequest) -> dict:
    result = evaluate_transaction_risk(req.samples)
    return result.model_dump()
