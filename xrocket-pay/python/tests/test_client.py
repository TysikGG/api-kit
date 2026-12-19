import hashlib
import hmac

import pytest
from pytest_httpx import HTTPXMock

from xrocket_pay import (
    XRocketForbiddenError,
    XRocketNotFoundError,
    XRocketPay,
    XRocketPayError,
    XRocketRateLimitError,
    XRocketUnauthorizedError,
    verify_webhook_signature,
)

BASE = "https://pay.api.xrocket.exchange"


def test_testnet_base_url(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://pay.api.testnet.xrocket.exchange/health",
        json={"status": "ok"},
    )
    with XRocketPay(token="jwt-token", testnet=True) as client:
        assert client.health() == {"status": "ok"}


def test_app_and_public_endpoints(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(method="GET", url=f"{BASE}/health", json={"status": "ok"})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/app-info", json={"id": "app_1"})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/balances", json={"balances": []})
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE}/api/v1/currencies?kind=crypto",
        json={"currencies": ["TON", "USDT"]},
    )
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE}/api/v1/rates?base=USD&assets=TON",
        json={"rates": []},
    )
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE}/api/v1/app-info",
        status_code=401,
        json={"message": "Unauthorized"},
    )
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE}/api/v1/balances",
        status_code=429,
        json={"message": "Rate limit"},
    )

    with XRocketPay(token="jwt-token") as client:
        assert client.health() == {"status": "ok"}
        assert client.get_app_info() == {"id": "app_1"}
        assert client.get_balances() == {"balances": []}
        assert client.get_currencies(kind="crypto") == {"currencies": ["TON", "USDT"]}
        assert client.get_rates(base="USD", assets="TON") == {"rates": []}
        with pytest.raises(XRocketUnauthorizedError):
            client.get_app_info()
        with pytest.raises(XRocketRateLimitError):
            client.get_balances()


def test_invoice_endpoints(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(method="POST", url=f"{BASE}/api/v1/invoices", json={"id": "inv_1"})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/invoices", json={"items": []})
    httpx_mock.add_response(
        method="GET", url=f"{BASE}/api/v1/invoice?invoiceId=inv_1", json={"id": "inv_1"}
    )
    httpx_mock.add_response(
        method="DELETE", url=f"{BASE}/api/v1/invoice?invoiceId=inv_1", json={"deleted": True}
    )
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE}/api/v1/invoice/payments?invoiceId=inv_1",
        json={"items": []},
    )
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE}/api/v1/invoices/payments/address?invoiceId=inv_1",
        status_code=201,
        json={"address": "UQ..."},
    )
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE}/api/v1/invoice?invoiceId=missing",
        status_code=404,
        json={"message": "Not found"},
    )

    with XRocketPay(token="jwt-token") as client:
        assert client.create_invoice({"priceAmount": "10"}) == {"id": "inv_1"}
        assert client.get_invoices() == {"items": []}
        assert client.get_invoice(invoice_id="inv_1") == {"id": "inv_1"}
        assert client.delete_invoice(invoice_id="inv_1") == {"deleted": True}
        assert client.get_invoice_payments(invoice_id="inv_1") == {"items": []}
        assert client.create_invoice_payment_address("TON", invoice_id="inv_1") == {
            "address": "UQ..."
        }
        with pytest.raises(XRocketNotFoundError):
            client.get_invoice(invoice_id="missing")


def test_cheque_endpoints(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST", url=f"{BASE}/api/v1/personal-cheques", json={"id": "pc_1"}
    )
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/personal-cheques", json={"items": []})
    httpx_mock.add_response(
        method="GET", url=f"{BASE}/api/v1/personal-cheque?id=pc_1", json={"id": "pc_1"}
    )
    httpx_mock.add_response(
        method="PUT", url=f"{BASE}/api/v1/personal-cheques", json={"id": "pc_1"}
    )
    httpx_mock.add_response(
        method="DELETE", url=f"{BASE}/api/v1/personal-cheques?id=pc_1", json={"deleted": True}
    )

    httpx_mock.add_response(
        method="POST", url=f"{BASE}/api/v1/multi-cheques", status_code=201, json={"id": "mc_1"}
    )
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/multi-cheques", json={"items": []})
    httpx_mock.add_response(
        method="GET", url=f"{BASE}/api/v1/multi-cheque?id=mc_1", json={"id": "mc_1"}
    )
    httpx_mock.add_response(method="PUT", url=f"{BASE}/api/v1/multi-cheques", json={"id": "mc_1"})
    httpx_mock.add_response(
        method="DELETE", url=f"{BASE}/api/v1/multi-cheques?id=mc_1", json={"deleted": True}
    )
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE}/api/v1/personal-cheques",
        status_code=403,
        json={"message": "Forbidden"},
    )

    with XRocketPay(token="jwt-token") as client:
        assert client.create_personal_cheque({"asset": "USDT", "amount": "1"}) == {"id": "pc_1"}
        assert client.get_personal_cheques() == {"items": []}
        assert client.get_personal_cheque({"id": "pc_1"}) == {"id": "pc_1"}
        assert client.update_personal_cheque({"id": "pc_1"}) == {"id": "pc_1"}
        assert client.delete_personal_cheque({"id": "pc_1"}) == {"deleted": True}

        assert client.create_multi_cheque({"asset": "USDT", "amountPerUser": "1", "users": 5}) == {
            "id": "mc_1"
        }
        assert client.get_multi_cheques() == {"items": []}
        assert client.get_multi_cheque({"id": "mc_1"}) == {"id": "mc_1"}
        assert client.update_multi_cheque({"id": "mc_1"}) == {"id": "mc_1"}
        assert client.delete_multi_cheque({"id": "mc_1"}) == {"deleted": True}
        with pytest.raises(XRocketForbiddenError):
            client.create_personal_cheque({"asset": "USDT", "amount": "1"})


def test_payout_withdrawal_and_swap_endpoints(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(method="POST", url=f"{BASE}/api/v1/payouts", json={"id": "po_1"})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/payouts", json={"items": []})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/payout?id=po_1", json={"id": "po_1"})
    httpx_mock.add_response(method="POST", url=f"{BASE}/api/v1/mass-payouts", json={"count": 1})

    httpx_mock.add_response(method="POST", url=f"{BASE}/api/v1/withdrawals", json={"id": "wd_1"})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/withdrawals", json={"items": []})
    httpx_mock.add_response(
        method="GET", url=f"{BASE}/api/v1/withdrawal?id=wd_1", json={"id": "wd_1"}
    )
    httpx_mock.add_response(
        method="GET", url=f"{BASE}/api/v1/withdrawal-quotas", json={"quotas": []}
    )
    httpx_mock.add_response(
        method="POST", url=f"{BASE}/api/v1/withdrawal-link", json={"url": "https://..."}
    )

    httpx_mock.add_response(
        method="POST", url=f"{BASE}/api/v1/swap", status_code=201, json={"id": "sw_1"}
    )
    httpx_mock.add_response(method="POST", url=f"{BASE}/api/v1/swap/estimate", json={"rate": "1.2"})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/swaps", json={"items": []})
    httpx_mock.add_response(method="GET", url=f"{BASE}/api/v1/swap/sw_1", json={"id": "sw_1"})
    httpx_mock.add_response(
        method="GET", url=f"{BASE}/api/v1/swap/assets-in", json={"assets": ["USDT"]}
    )
    httpx_mock.add_response(
        method="GET", url=f"{BASE}/api/v1/swap/assets-out", json={"assets": ["TON"]}
    )
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE}/api/v1/swap/params?assetIn=USDT&assetOut=TON",
        json={"min": "1", "max": "1000"},
    )
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE}/api/v1/swap",
        status_code=400,
        json={"message": "Invalid pair", "code": "BAD_PAIR"},
    )

    with XRocketPay(token="jwt-token") as client:
        assert client.create_payout({"target": "123", "asset": "USDT", "amount": "1"}) == {
            "id": "po_1"
        }
        assert client.get_payouts() == {"items": []}
        assert client.get_payout({"id": "po_1"}) == {"id": "po_1"}
        assert client.create_mass_payouts({"asset": "USDT", "payouts": []}) == {"count": 1}

        assert client.create_withdrawal({"network": "TON", "address": "EQ..."}) == {"id": "wd_1"}
        assert client.get_withdrawals() == {"items": []}
        assert client.get_withdrawal({"id": "wd_1"}) == {"id": "wd_1"}
        assert client.get_withdrawal_quotas() == {"quotas": []}
        assert client.create_withdrawal_link({"network": "TON"}) == {"url": "https://..."}

        assert client.create_swap({"fromAsset": "USDT", "toAsset": "TON", "amount": "10"}) == {
            "id": "sw_1"
        }
        assert client.estimate_swap({"fromAsset": "USDT", "toAsset": "TON", "amount": "10"}) == {
            "rate": "1.2"
        }
        assert client.get_swaps() == {"items": []}
        assert client.get_swap("sw_1") == {"id": "sw_1"}
        assert client.get_swap_assets_in() == {"assets": ["USDT"]}
        assert client.get_swap_assets_out() == {"assets": ["TON"]}
        assert client.get_swap_params(asset_in="USDT", asset_out="TON") == {
            "min": "1",
            "max": "1000",
        }
        with pytest.raises(XRocketPayError):
            client.create_swap({"fromAsset": "A", "toAsset": "B", "amount": "1"})


def test_verify_webhook_signature() -> None:
    secret = "whsec_test"
    body = '{"event":"invoice_paid"}'
    ts = "1761724800000"
    sig = hmac.new(secret.encode("utf-8"), f"{ts}.{body}".encode(), hashlib.sha256).hexdigest()

    headers = {
        "Signature": sig,
        "Signature-Version": "v1",
        "Signature-Timestamp": ts,
    }

    assert verify_webhook_signature(secret, body, headers, now_ms=1761724801000) is True
    assert verify_webhook_signature(secret, body, headers, now_ms=1761725800000) is False
    assert (
        verify_webhook_signature(
            secret, body, {**headers, "Signature-Version": "v2"}, now_ms=1761724801000
        )
        is False
    )
    assert (
        verify_webhook_signature(
            secret, body, {**headers, "Signature": "deadbeef"}, now_ms=1761724801000
        )
        is False
    )
