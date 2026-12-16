from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from app.calculations import (
    calculate_daily_accrued_interest,
    calculate_processing_fee,
    reconcile_settlement_totals,
)
from app.knowledge_pipeline import KnowledgeDocument, chunk_document, retrieve_authorized_chunks
from app.main import app

client = TestClient(app)


def test_decimal_fee_bankers_rounding():
    assert calculate_processing_fee("100.00", rate_bps=150) == Decimal("1.80")
    assert calculate_processing_fee("0.00", rate_bps=150) == Decimal("0.30")
    with pytest.raises(ValueError):
        calculate_processing_fee("-10.00")


def test_daily_interest_boundary():
    assert calculate_daily_accrued_interest("100000.00", "4.50", 30) == Decimal("369.86")


def test_reconciliation_mismatch_detection():
    balanced = reconcile_settlement_totals(["100.10", "200.20"], ["300.30"])
    assert balanced["balanced"] is True
    mismatch = reconcile_settlement_totals(["100.10"], ["99.10"])
    assert mismatch["balanced"] is False
    assert mismatch["discrepancy"] == "1.00"


def test_rag_tenant_and_role_isolation():
    doc_a = KnowledgeDocument(
        id="doc-1",
        tenant_id="tenant-alpha",
        allowed_roles=["finance_admin"],
        title="Treasury Policy",
        content="Treasury sweep threshold is 50000 USD.",
    )
    doc_b = KnowledgeDocument(
        id="doc-2",
        tenant_id="tenant-beta",
        allowed_roles=["customer"],
        title="Beta Secret",
        content="Beta internal ledger note.",
    )
    chunks = chunk_document(doc_a) + chunk_document(doc_b)
    results = retrieve_authorized_chunks(chunks, "treasury", "tenant-alpha", "customer")
    assert len(results) == 0
    admin_results = retrieve_authorized_chunks(chunks, "treasury", "tenant-alpha", "finance_admin")
    assert len(admin_results) == 1


def test_fastapi_risk_endpoint():
    response = client.post(
        "/v1/risk/score",
        json={
            "samples": [
                {"id": "1", "amount": "15000.00", "seconds_since_prior": 10, "is_new_beneficiary": True},
                {"id": "2", "amount": "12000.00", "seconds_since_prior": 12, "is_reversal": True},
            ]
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["severity"] == "HIGH"
    assert body["score"] >= 65
