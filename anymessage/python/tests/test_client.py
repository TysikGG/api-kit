"""Unit tests for the AnyMessage Python client."""

from __future__ import annotations

import pytest
from pytest_httpx import HTTPXMock

from anymessage import (
    AnyMessage,
    AnyMessageActivationError,
    AnyMessageAuthError,
    AnyMessageBalanceError,
    AnyMessageError,
    AnyMessageNoEmailsError,
    AnyMessageRatioBlockError,
    AnyMessageValidationError,
    AnyMessageWaitMessageError,
)


@pytest.fixture
def client() -> AnyMessage:
    return AnyMessage("test-token")


def test_constructor_requires_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ANYMESSAGE_TOKEN", raising=False)
    monkeypatch.delenv("ANYMESSAGE_API_TOKEN", raising=False)
    with pytest.raises(AnyMessageAuthError):
        AnyMessage()


def test_constructor_reads_env_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ANYMESSAGE_TOKEN", "env-token")
    with AnyMessage() as c:
        assert c._token == "env-token"


def test_get_balance_success(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/user/balance?token=test-token",
        json={"status": "success", "balance": "12.5"},
    )
    assert client.get_balance() == 12.5


def test_get_balance_error(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/user/balance?token=test-token",
        json={"status": "error", "value": "token"},
    )
    with pytest.raises(AnyMessageAuthError):
        client.get_balance()


def test_get_email_quantity_success(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/email/quantity?token=test-token&site=instagram.com",
        json={"status": "success", "data": {"gmx.com": {"count": 10}}},
    )
    assert client.get_email_quantity("instagram.com") == {"gmx.com": {"count": 10}}


def test_get_email_quantity_error(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/email/quantity?token=test-token&site=bad",
        json={"status": "error", "value": "site"},
    )
    with pytest.raises(AnyMessageValidationError):
        client.get_email_quantity("bad")


def test_order_email_success(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url=(
            "https://api.anymessage.shop/email/order"
            "?token=test-token&site=instagram.com&domain=mailcom%2Cgmx&regex=%5Cd%2B&subject=Code"
        ),
        json={"status": "success", "id": "1001", "email": "anymessagetest@gmx.com"},
    )
    order = client.order_email(
        "instagram.com",
        ["mailcom", "gmx"],
        regex=r"\d+",
        subject="Code",
    )
    assert order["id"] == "1001"
    assert order["email"] == "anymessagetest@gmx.com"


@pytest.mark.parametrize(
    ("error_value", "exc_cls"),
    [
        ("no balance", AnyMessageBalanceError),
        ("no emails", AnyMessageNoEmailsError),
        ("ratio block", AnyMessageRatioBlockError),
        ("domain", AnyMessageValidationError),
    ],
)
def test_order_email_errors(
    client: AnyMessage,
    httpx_mock: HTTPXMock,
    error_value: str,
    exc_cls: type[AnyMessageError],
) -> None:
    httpx_mock.add_response(json={"status": "error", "value": error_value})
    with pytest.raises(exc_cls):
        client.order_email("instagram.com", "gmx.com")


def test_get_message_json_and_preview(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/email/getmessage?token=test-token&id=1001",
        json={"status": "success", "value": None, "message": "<html>Hello</html>"},
    )
    msg = client.get_message("1001")
    assert isinstance(msg, dict)
    assert msg["message"] == "<html>Hello</html>"

    httpx_mock.add_response(
        url="https://api.anymessage.shop/email/getmessage?token=test-token&id=1001&preview=1",
        text="<!DOCTYPE html><html><body>Hi</body></html>",
    )
    html = client.get_message("1001", preview=True)
    assert html == "<!DOCTYPE html><html><body>Hi</body></html>"


def test_get_message_errors(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(json={"status": "error", "value": "wait message"})
    with pytest.raises(AnyMessageWaitMessageError):
        client.get_message("1001")

    httpx_mock.add_response(json={"status": "error", "value": "activation canceled"})
    with pytest.raises(AnyMessageActivationError):
        client.get_message("1001")


def test_reorder_email_success_and_error(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/email/reorder?token=test-token&id=1001",
        json={"status": "success", "id": "1002", "email": "anymessagetest@gmx.com"},
    )
    res = client.reorder_email(id="1001")
    assert res["id"] == "1002"

    httpx_mock.add_response(
        url=(
            "https://api.anymessage.shop/email/reorder"
            "?token=test-token&email=anymessagetest%40gmx.com&site=instagram.com"
        ),
        json={"status": "success", "id": "1003", "email": "anymessagetest@gmx.com"},
    )
    res2 = client.reorder_email(email="anymessagetest@gmx.com", site="instagram.com")
    assert res2["id"] == "1003"

    httpx_mock.add_response(json={"status": "error", "value": "email banned"})
    with pytest.raises(AnyMessageActivationError):
        client.reorder_email(id="1001")

    with pytest.raises(AnyMessageValidationError):
        client.reorder_email()


def test_cancel_email_success_and_error(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/email/cancel?token=test-token&id=1001",
        json={"status": "success", "value": "activation canceled"},
    )
    res = client.cancel_email("1001")
    assert res["value"] == "activation canceled"

    httpx_mock.add_response(json={"status": "error", "value": "activation already canceled"})
    with pytest.raises(AnyMessageActivationError):
        client.cancel_email("1001")


def test_ratio_endpoints(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/user/getratio?token=test-token&full=",
        json={
            "status": "success",
            "data": [
                {
                    "site": "instagram",
                    "domain": "gmx.com",
                    "success": 10,
                    "cancels": 2,
                    "all": 12,
                    "ratio": 0.833,
                    "cancel_percent": 0,
                }
            ],
        },
    )
    ratios = client.get_ratio(full=True)
    assert len(ratios) == 1
    assert ratios[0]["site"] == "instagram"

    httpx_mock.add_response(json={"status": "error", "value": "token"})
    with pytest.raises(AnyMessageAuthError):
        client.get_ratio()

    httpx_mock.add_response(
        url="https://api.anymessage.shop/user/enableBlockRatio?token=test-token",
        json={"status": "success"},
    )
    assert client.enable_block_ratio()["status"] == "success"

    httpx_mock.add_response(json={"status": "error", "value": "token"})
    with pytest.raises(AnyMessageAuthError):
        client.enable_block_ratio()

    httpx_mock.add_response(
        url="https://api.anymessage.shop/user/disableBlockRatio?token=test-token",
        json={"status": "success"},
    )
    assert client.disable_block_ratio()["status"] == "success"

    httpx_mock.add_response(json={"status": "error", "value": "token"})
    with pytest.raises(AnyMessageAuthError):
        client.disable_block_ratio()


def test_longlive_quantity(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/longlive-email/quantity?token=test-token&site=instagram.com",
        json={"status": "success", "data": {"hotmail.com": {"count": 93, "price": 0.006}}},
    )
    stock = client.get_longlive_quantity("instagram.com")
    assert stock["hotmail.com"]["count"] == 93

    httpx_mock.add_response(json={"status": "error", "value": "site"})
    with pytest.raises(AnyMessageValidationError):
        client.get_longlive_quantity("bad")


def test_order_longlive_email(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url=(
            "https://api.anymessage.shop/longlive-email/order"
            "?token=test-token&site=instagram.com&domain=hotmail.com&count=2"
        ),
        json={
            "status": "success",
            "count": 2,
            "emails": [
                {
                    "id": 66,
                    "email": "a@hotmail.com",
                    "imap": {"password": "p1", "link": "stackmind.buzz", "port": "993"},
                },
                {
                    "id": 67,
                    "email": "b@hotmail.com",
                    "imap": {"password": "p2", "link": "stackmind.buzz", "port": "993"},
                },
            ],
            "total_price": 0.012,
        },
    )
    order = client.order_longlive_email("instagram.com", "hotmail.com", count=2)
    assert order["count"] == 2
    assert len(order["emails"]) == 2

    httpx_mock.add_response(json={"status": "error", "value": "no balance"})
    with pytest.raises(AnyMessageBalanceError):
        client.order_longlive_email("instagram.com", "hotmail.com")


def test_longlive_history(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url="https://api.anymessage.shop/longlive-email/history?token=test-token&offset=1&limit=10",
        json={
            "status": "success",
            "data": {
                "124": [
                    {
                        "alive": True,
                        "messages": None,
                        "id": 124,
                        "from": "instagram",
                        "imap": {"password": "pw", "link": "stackmind.buzz", "port": 993},
                        "price": 0.006,
                        "email": "example@outlook.com",
                        "received_at": 1771879100,
                    }
                ]
            },
        },
    )
    history = client.get_longlive_history(offset=1, limit=10)
    assert history["124"][0]["email"] == "example@outlook.com"

    httpx_mock.add_response(json={"status": "error", "value": "token"})
    with pytest.raises(AnyMessageAuthError):
        client.get_longlive_history()


def test_longlive_last_messages(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url=(
            "https://api.anymessage.shop/longlive-email/getlastmessages"
            "?token=test-token&id=124&subject=Code"
        ),
        json={
            "status": "success",
            "data": [
                {
                    "subject": "Code",
                    "from": "noreply@instagram.com",
                    "message": "<p>123456</p>",
                    "created_at": "1771879200",
                }
            ],
        },
    )
    msgs = client.get_longlive_last_messages(124, subject="Code")
    assert msgs[0]["subject"] == "Code"

    httpx_mock.add_response(json={"status": "error", "value": "no activation"})
    with pytest.raises(AnyMessageActivationError):
        client.get_longlive_last_messages(999)


def test_longlive_messages(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url=(
            "https://api.anymessage.shop/longlive-email/getmessages"
            "?token=test-token&id=124&created_at=1771879000&subject=Welcome"
        ),
        json={
            "status": "success",
            "data": [
                {
                    "id": "124",
                    "email": "example@outlook.com",
                    "from": "instagram",
                    "imap": {"password": "pw", "link": "stackmind.buzz", "port": "993"},
                    "created_at": "1771879100",
                }
            ],
        },
    )
    msgs = client.get_longlive_messages(124, created_at=1771879000, subject="Welcome")
    assert msgs[0]["email"] == "example@outlook.com"

    httpx_mock.add_response(json={"status": "error", "value": "no activation"})
    with pytest.raises(AnyMessageActivationError):
        client.get_longlive_messages(999)


def test_find_longlive_email(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        url=(
            "https://api.anymessage.shop/longlive-email/findemail"
            "?token=test-token&email=example%40outlook.com"
        ),
        json={
            "status": "success",
            "data": [
                {
                    "id": "124",
                    "email": "example@outlook.com",
                    "from": "instagram",
                    "imap": {"password": "pw", "link": "stackmind.buzz", "port": "993"},
                    "created_at": "1771879100",
                }
            ],
        },
    )
    found = client.find_longlive_email("example@outlook.com")
    assert len(found) == 1

    httpx_mock.add_response(
        url=(
            "https://api.anymessage.shop/longlive-email/findemail"
            "?token=test-token&email=missing%40outlook.com"
        ),
        json=[],
    )
    assert client.find_longlive_email("missing@outlook.com") == []

    httpx_mock.add_response(json={"status": "error", "value": "token"})
    with pytest.raises(AnyMessageAuthError):
        client.find_longlive_email("example@outlook.com")


def test_http_error_wrapping(client: AnyMessage, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        status_code=500,
        json={"status": "error", "value": "internal error"},
    )
    with pytest.raises(AnyMessageError):
        client.get_balance()
