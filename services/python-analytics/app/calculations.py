"""Assessment 05: Decimal-precision financial fee, interest, and reconciliation math."""

from decimal import Decimal, ROUND_HALF_EVEN
from typing import List


def _to_decimal(value: str | int | float | Decimal) -> Decimal:
    if isinstance(value, float):
        return Decimal(str(value))
    return Decimal(value)


def calculate_processing_fee(
    amount: str | int | float | Decimal,
    rate_bps: int = 150,
    fixed_fee: str = "0.30",
) -> Decimal:
    """Calculate fee using Decimal and banker's rounding (ROUND_HALF_EVEN).

    rate_bps=150 equals 1.50%. Rejects negative amounts.
    """
    amt = _to_decimal(amount)
    if amt < Decimal("0"):
        raise ValueError("Amount must be non-negative")
    if rate_bps < 0:
        raise ValueError("Basis points must be non-negative")

    rate = Decimal(rate_bps) / Decimal("10000")
    fee = (amt * rate) + Decimal(fixed_fee)
    return fee.quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)


def calculate_daily_accrued_interest(
    principal: str | int | float | Decimal,
    annual_rate_pct: str | int | float | Decimal,
    days: int,
) -> Decimal:
    """Calculate simple daily treasury yield interest on a 365-day year."""
    p = _to_decimal(principal)
    r = _to_decimal(annual_rate_pct) / Decimal("100")
    if p < Decimal("0") or r < Decimal("0") or days < 0:
        raise ValueError("Principal, rate, and days must be non-negative")

    interest = p * r * (Decimal(days) / Decimal("365"))
    return interest.quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)


def reconcile_settlement_totals(
    ledger_amounts: List[str],
    provider_amounts: List[str],
) -> dict:
    """Compare ledger settled total against provider batch total with exact Decimal math."""
    ledger_sum = sum((_to_decimal(x) for x in ledger_amounts), Decimal("0.00"))
    provider_sum = sum((_to_decimal(x) for x in provider_amounts), Decimal("0.00"))
    delta = (ledger_sum - provider_sum).quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)
    return {
        "ledger_total": str(ledger_sum.quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)),
        "provider_total": str(provider_sum.quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)),
        "discrepancy": str(delta),
        "balanced": delta == Decimal("0.00"),
    }
