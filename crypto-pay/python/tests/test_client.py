import hashlib
import hmac
import json

import pytest
from pytest_httpx import HTTPXMock

from crypto_pay import CryptoPay, CryptoPayError, verify_webhook_signature

SAMPLE_INVOICE = {
    "invoice_id": 1,
    "hash": "IVabc",
    "currency_type": "crypto",
    "asset": "USDT",
    "amount": "12.50",
    "bot_invoice_url": "https://t.me/CryptoBot?start=IVabc",
    "mini_app_invoice_url": "https://t.me/CryptoBot/app?startapp=invoice-IVabc",
    "web_app_invoice_url": "https://app.send.tg/invoices/IVabc",
    "status": "active",
    "created_at": "2026-01-01T00:00:00Z",
    "allow_comments": True,
    "allow_anonymous": True,
    "paid_anonymously": False,
}


def test_missing_token_raises() -> None:
    with pytest.raises(ValueError, match="token is required"):
        CryptoPay(token="")


def test_testnet_base_url(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://testnet-pay.crypt.bot/api/getMe",
        json={
            "ok": True,
            "result": {
                "app_id": 1,
                "name": "TestApp",
                "payment_processing_bot_username": "CryptoTestnetBot",
            },
        },
    )
    with CryptoPay(token="12345:TEST", testnet=True) as client:
        me = client.get_me()
    assert me["name"] == "TestApp"


def test_get_me_success_and_error(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://pay.crypt.bot/api/getMe",
        json={
            "ok": True,
            "result": {
                "app_id": 1,
                "name": "MyApp",
                "payment_processing_bot_username": "CryptoBot",
            },
        },
    )
    with CryptoPay(token="12345:TEST") as client:
        me = client.get_me()
    assert me["app_id"] == 1
    req = httpx_mock.get_request()
    assert req is not None
    assert req.headers["crypto-pay-api-token"] == "12345:TEST"

    httpx_mock.add_response(
        method="GET",
        url="https://pay.crypt.bot/api/getMe",
        status_code=401,
        json={"ok": False, "error": {"code": 401, "name": "UNAUTHORIZED"}},
    )
    with CryptoPay(token="bad") as client:
        with pytest.raises(CryptoPayError) as exc_info:
            client.get_me()
    assert exc_info.value.code == 401
    assert exc_info.value.error_name == "UNAUTHORIZED"


def test_create_and_delete_invoice(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/createInvoice",
        json={"ok": True, "result": SAMPLE_INVOICE},
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/deleteInvoice",
        json={"ok": True, "result": True},
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/deleteInvoice",
        status_code=404,
        json={"ok": False, "error": {"code": 404, "name": "INVOICE_NOT_FOUND"}},
    )

    with CryptoPay(token="12345:TEST") as client:
        inv = client.create_invoice(asset="USDT", amount="12.50")
        assert inv["invoice_id"] == 1
        assert client.delete_invoice(1) is True
        with pytest.raises(CryptoPayError):
            client.delete_invoice(999)


def test_create_and_delete_check(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/createCheck",
        json={
            "ok": True,
            "result": {
                "check_id": 10,
                "hash": "CQabc",
                "asset": "USDT",
                "amount": "5.00",
                "bot_check_url": "https://t.me/CryptoBot?start=CQabc",
                "status": "active",
                "created_at": "2026-01-01T00:00:00Z",
            },
        },
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/deleteCheck",
        json={"ok": True, "result": True},
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/deleteCheck",
        status_code=404,
        json={"ok": False, "error": {"code": 404, "name": "CHECK_NOT_FOUND"}},
    )

    with CryptoPay(token="12345:TEST") as client:
        check = client.create_check(asset="USDT", amount="5.00")
        assert check["check_id"] == 10
        assert client.delete_check(10) is True
        with pytest.raises(CryptoPayError):
            client.delete_check(999)


def test_transfer_and_swap(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/transfer",
        json={
            "ok": True,
            "result": {
                "transfer_id": 7,
                "spend_id": "sp-1",
                "user_id": 123,
                "asset": "USDT",
                "amount": "2.00",
                "status": "completed",
                "completed_at": "2026-01-01T00:00:00Z",
            },
        },
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/swap",
        json={
            "ok": True,
            "result": {
                "swap_id": "k3VqT8mZb1XcR5nWy7LpD",
                "spend_id": "order-1",
                "source_asset": "TON",
                "source_amount": "10",
                "target_asset": "USDT",
                "target_amount": "24.5",
                "rate": "2.45",
            },
        },
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/swap",
        status_code=400,
        json={"ok": False, "error": {"code": 400, "name": "SOURCE_ASSET_INVALID"}},
    )

    with CryptoPay(token="12345:TEST") as client:
        tx = client.transfer(user_id=123, asset="USDT", amount="2.00", spend_id="sp-1")
        assert tx["transfer_id"] == 7
        sw = client.swap(source_asset="TON", target_asset="USDT", amount="10", spend_id="order-1")
        assert sw["swap_id"] == "k3VqT8mZb1XcR5nWy7LpD"
        with pytest.raises(CryptoPayError):
            client.swap(source_asset="BAD", target_asset="USDT", amount="10", spend_id="order-2")


def test_list_and_info_endpoints(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/getInvoices",
        json={"ok": True, "result": {"items": [SAMPLE_INVOICE]}},
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/getChecks",
        json={"ok": True, "result": {"items": []}},
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/getTransfers",
        json={"ok": True, "result": {"items": []}},
    )
    httpx_mock.add_response(
        method="GET",
        url="https://pay.crypt.bot/api/getBalance",
        json={"ok": True, "result": [{"currency_code": "USDT", "available": "100", "onhold": "0"}]},
    )
    httpx_mock.add_response(
        method="GET",
        url="https://pay.crypt.bot/api/getExchangeRates",
        json={
            "ok": True,
            "result": [
                {
                    "is_valid": True,
                    "is_crypto": True,
                    "is_fiat": False,
                    "source": "TON",
                    "target": "USD",
                    "rate": "2.45",
                }
            ],
        },
    )
    httpx_mock.add_response(
        method="GET",
        url="https://pay.crypt.bot/api/getCurrencies",
        json={
            "ok": True,
            "result": [
                {
                    "is_blockchain": True,
                    "is_stablecoin": True,
                    "is_fiat": False,
                    "name": "Tether",
                    "code": "USDT",
                    "decimals": 6,
                }
            ],
        },
    )
    httpx_mock.add_response(
        method="POST",
        url="https://pay.crypt.bot/api/getStats",
        json={
            "ok": True,
            "result": {
                "volume": 100,
                "conversion": 50,
                "unique_users_count": 5,
                "created_invoice_count": 10,
                "paid_invoice_count": 5,
                "start_at": "2026-01-01T00:00:00Z",
                "end_at": "2026-01-02T00:00:00Z",
            },
        },
    )
    httpx_mock.add_response(
        method="GET",
        url="https://pay.crypt.bot/api/getBalance",
        status_code=401,
        json={"ok": False, "error": {"code": 401, "name": "UNAUTHORIZED"}},
    )

    with CryptoPay(token="12345:TEST") as client:
        assert len(client.get_invoices(status="active")["items"]) == 1
        assert client.get_checks()["items"] == []
        assert client.get_transfers()["items"] == []
        assert client.get_balance()[0]["currency_code"] == "USDT"
        assert client.get_exchange_rates()[0]["rate"] == "2.45"
        assert client.get_currencies()[0]["code"] == "USDT"
        assert client.get_stats()["paid_invoice_count"] == 5
        with pytest.raises(CryptoPayError):
            client.get_balance()


def test_verify_webhook_signature() -> None:
    token = "12345:SECRET"
    body = json.dumps({"update_id": 1, "update_type": "invoice_paid"})
    secret = hashlib.sha256(token.encode("utf-8")).digest()
    valid_sig = hmac.new(secret, body.encode("utf-8"), hashlib.sha256).hexdigest()

    assert verify_webhook_signature(token, body, valid_sig) is True
    assert verify_webhook_signature(token, body, "bad-signature") is False
    assert verify_webhook_signature(token, body, None) is False
    assert verify_webhook_signature("", body, valid_sig) is False
