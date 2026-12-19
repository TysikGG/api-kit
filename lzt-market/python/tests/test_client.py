import json

import pytest
from pytest_httpx import HTTPXMock

from lzt_market import (
    LztMarket,
    LztMarketError,
    LztMarketForbiddenError,
    LztMarketNotFoundError,
    LztMarketRateLimitError,
    LztMarketUnauthorizedError,
    verify_webhook_secret,
)

SAMPLE_SYSTEM_INFO = {
    "rate_limit": {"limit": 300, "remaining": 299, "reset": 1735689660},
    "visitor_id": 12345,
    "time": 1735689600,
    "log_id": 999,
}

SAMPLE_INVOICE = {
    "additional_data": '{"order":1}',
    "amount": 500,
    "comment": "Order #1",
    "expires_at": 1735693200,
    "invoice_date": 1735689600,
    "invoice_id": 12345,
    "is_test": False,
    "merchant_id": 77,
    "paid_date": 0,
    "payer_user_id": 0,
    "payment_id": "order-1",
    "resend_attempts": 0,
    "status": "not_paid",
    "url": "https://lzt.market/invoice/12345/",
    "url_callback": "https://example.com/callback",
    "url_success": "https://example.com/success",
    "user_id": 100,
}


def test_missing_token_raises() -> None:
    with pytest.raises(ValueError, match="token is required"):
        LztMarket(token="")


def test_create_invoice_success(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://api.lzt.market/invoice?locale=en",
        json={"invoice": SAMPLE_INVOICE, "system_info": SAMPLE_SYSTEM_INFO},
    )

    with LztMarket(token="test-token", locale="en") as client:
        res = client.create_invoice(
            currency="rub",
            amount=500,
            payment_id="order-1",
            comment="Order #1",
            url_success="https://example.com/success",
            url_callback="https://example.com/callback",
            merchant_id=77,
        )

    assert res["invoice"]["invoice_id"] == 12345
    req = httpx_mock.get_request()
    assert req is not None
    assert req.headers["authorization"] == "Bearer test-token"
    assert json.loads(req.content) == {
        "currency": "rub",
        "amount": 500,
        "payment_id": "order-1",
        "comment": "Order #1",
        "url_success": "https://example.com/success",
        "url_callback": "https://example.com/callback",
        "merchant_id": 77,
    }


def test_create_invoice_error(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://api.lzt.market/invoice",
        status_code=400,
        json={"errors": ["Please enter the invoice amount from 1 to 100000"]},
    )

    with LztMarket(token="test-token") as client:
        with pytest.raises(LztMarketError) as exc_info:
            client.create_invoice(
                currency="rub",
                amount=0,
                payment_id="order-bad",
                comment="bad",
                url_success="https://example.com/success",
                merchant_id=77,
            )

    assert exc_info.value.status_code == 400
    assert exc_info.value.errors == ["Please enter the invoice amount from 1 to 100000"]


def test_get_invoice_success(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/invoice?invoice_id=12345",
        json={"invoice": SAMPLE_INVOICE, "system_info": SAMPLE_SYSTEM_INFO},
    )

    with LztMarket(token="test-token") as client:
        res = client.get_invoice(invoice_id=12345)

    assert res["invoice"]["payment_id"] == "order-1"


def test_get_invoice_requires_identifier() -> None:
    with LztMarket(token="test-token") as client:
        with pytest.raises(ValueError, match="Either invoice_id or payment_id"):
            client.get_invoice()


def test_get_invoice_not_found(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/invoice?invoice_id=999999",
        status_code=404,
        json={"errors": ["Invoice not found"]},
    )

    with LztMarket(token="test-token") as client:
        with pytest.raises(LztMarketNotFoundError):
            client.get_invoice(invoice_id=999999)


def test_list_invoices_success(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/invoice/list?page=2&currency=usd&status=paid",
        json={
            "invoices": [SAMPLE_INVOICE],
            "count": 1,
            "page": 2,
            "perPage": 20,
            "system_info": SAMPLE_SYSTEM_INFO,
        },
    )

    with LztMarket(token="test-token") as client:
        res = client.list_invoices(page=2, status="paid", currency="usd")

    assert res["count"] == 1
    assert len(res["invoices"]) == 1


def test_list_invoices_unauthorized(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/invoice/list",
        status_code=401,
        json={"errors": ["Invalid or expired access token."]},
    )

    with LztMarket(token="bad-token") as client:
        with pytest.raises(LztMarketUnauthorizedError):
            client.list_invoices()


def test_refund_invoice_success(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://api.lzt.market/invoice/refund",
        json={"invoice": SAMPLE_INVOICE, "system_info": SAMPLE_SYSTEM_INFO},
    )

    with LztMarket(token="test-token") as client:
        res = client.refund_invoice(12345)

    assert res["invoice"]["invoice_id"] == 12345
    req = httpx_mock.get_request()
    assert req is not None
    assert json.loads(req.content) == {"invoice_id": 12345}


def test_refund_invoice_forbidden(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url="https://api.lzt.market/invoice/refund",
        status_code=403,
        json={"errors": ["No permission"]},
    )

    with LztMarket(token="test-token") as client:
        with pytest.raises(LztMarketForbiddenError):
            client.refund_invoice(12345)


def test_get_balances_success(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/balance/exchange",
        json={
            "from": {
                "balance": {
                    "balance": "1000.00",
                    "convertedBalance": 1000,
                    "fullTitle": "Main balance",
                    "title": "Balance",
                    "type": "balance",
                }
            },
            "to": {"balance": {}},
            "system_info": SAMPLE_SYSTEM_INFO,
        },
    )

    with LztMarket(token="test-token") as client:
        res = client.get_balances()

    assert res["from"]["balance"]["balance"] == "1000.00"


def test_get_balances_rate_limit(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/balance/exchange",
        status_code=429,
        headers={"x-ratelimit-reset": "1735689700"},
        json={"errors": ["Too Many Requests"]},
    )

    with LztMarket(token="test-token") as client:
        with pytest.raises(LztMarketRateLimitError) as exc_info:
            client.get_balances()

    assert exc_info.value.rate_limit_reset == 1735689700.0


def test_get_currencies_success(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/currency",
        json={
            "currencies": {
                "USD": {
                    "title": "US Dollar",
                    "rate": 0.011,
                    "formattedRate": "0.011",
                    "symbol": "$",
                }
            },
            "lastUpdate": 1735689600,
            "visitorCurrency": "USD",
            "system_info": SAMPLE_SYSTEM_INFO,
        },
    )

    with LztMarket(token="test-token") as client:
        res = client.get_currencies()

    assert res["visitorCurrency"] == "USD"
    assert res["currencies"]["USD"]["symbol"] == "$"


def test_get_currencies_errors_in_200(httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url="https://api.lzt.market/currency",
        status_code=200,
        json={"errors": ["Unexpected API error"]},
    )

    with LztMarket(token="test-token") as client:
        with pytest.raises(LztMarketError):
            client.get_currencies()


def test_verify_webhook_secret() -> None:
    assert verify_webhook_secret("my-merchant-secret", "my-merchant-secret") is True
    assert verify_webhook_secret("wrong-secret", "my-merchant-secret") is False
    assert verify_webhook_secret(None, "my-merchant-secret") is False
    assert verify_webhook_secret("", "my-merchant-secret") is False
