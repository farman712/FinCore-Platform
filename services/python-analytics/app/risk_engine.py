"""Assessment 06: Synthetic transaction velocity & risk decision-support scorer.

Note: Risk scores are decision support indicators for analysts, not proof of fraud.
"""

from decimal import Decimal
from typing import List
from pydantic import BaseModel, Field


class TransactionSample(BaseModel):
    id: str
    amount: Decimal = Field(..., gt=0)
    seconds_since_prior: int = Field(..., ge=0)
    is_new_beneficiary: bool = False
    is_reversal: bool = False


class RiskAssessmentResult(BaseModel):
    score: float
    severity: str
    flags: List[str]
    advisory_note: str


def evaluate_transaction_risk(samples: List[TransactionSample]) -> RiskAssessmentResult:
    if not samples:
        return RiskAssessmentResult(
            score=0.0,
            severity="LOW",
            flags=[],
            advisory_note="Decision support only; no recent activity to evaluate.",
        )

    score = 0.0
    flags: List[str] = []

    rapid_bursts = sum(1 for s in samples if s.seconds_since_prior < 30)
    if rapid_bursts >= 2:
        score += 35.0
        flags.append(f"High velocity: {rapid_bursts} transfers within 30s intervals")

    large_transfers = sum(1 for s in samples if s.amount >= Decimal("10000.00"))
    if large_transfers > 0:
        score += 25.0 * min(large_transfers, 2)
        flags.append(f"Elevated value: {large_transfers} transfer(s) >= $10,000")

    new_beneficiaries = sum(1 for s in samples if s.is_new_beneficiary)
    if new_beneficiaries > 0:
        score += 15.0
        flags.append("Transfer directed to newly added beneficiary")

    reversals = sum(1 for s in samples if s.is_reversal)
    if reversals > 0:
        score += 20.0
        flags.append("Recent reversal or refund pattern detected")

    bounded_score = min(100.0, round(score, 2))
    severity = "HIGH" if bounded_score >= 65 else "MEDIUM" if bounded_score >= 30 else "LOW"

    return RiskAssessmentResult(
        score=bounded_score,
        severity=severity,
        flags=flags,
        advisory_note="Decision support indicator only — requires human analyst review before enforcement.",
    )
