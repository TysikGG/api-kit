import hashlib
import hmac
import json
from typing import Any

import httpx

from .errors import CryptoPayError, create_crypto_pay_error
from .types import (
    AppInfo,
    AppStats,
    Balance,
    Check,
    CheckStatus,
    Currency,
    CurrencyType,
    ExchangeRate,
    Invoice,
    InvoiceStatus,
    PaidBtnName,
    Swap,
    Transfer,
)

MAINNET_BASE_URL = "https://pay.crypt.bot/api"
TESTNET_BASE_URL = "https://testnet-pay.crypt.bot/api"
DEFAULT_TIMEOUT = 30.0


def verify_webhook_signature(
    token: str,
    body: str | bytes | dict[str, Any],
    signature: str | None,
) -> bool:
    """Verify the ``crypto-pay-api-signature`` HMAC-SHA-256 header of an incoming webhook.

    The secret key is ``SHA256(token)`` (raw digest bytes) and the signed payload is the
    raw JSON body.

    Args:
        token: Your Crypto Pay API token.
        body: Raw request body (``str`` or ``bytes``) or parsed JSON ``dict``.
        signature: Value of the ``crypto-pay-api-signature`` header.

    Returns:
        ``True`` if the signature matches, otherwise ``False``.

    Examples:
        >>> import hashlib, hmac
        >>> from crypto_pay import verify_webhook_signature
        >>> body = '{"update_id":1}'
        >>> sig = hmac.new(hashlib.sha256(b"t").digest(), body.encode(), hashlib.sha256).hexdigest()
        >>> verify_webhook_signature("t", body, sig)
        True
    """
    if not token or not signature:
        return False
    secret = hashlib.sha256(token.encode("utf-8")).digest()
    if isinstance(body, bytes):
        raw = body
    elif isinstance(body, str):
        raw = body.encode("utf-8")
    else:
        raw = json.dumps(body, separators=(",", ":")).encode("utf-8")
    expected = hmac.new(secret, raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


class CryptoPay:
    """Synchronous client for the Crypto Bot Crypto Pay API.

    Args:
        token: Crypto Pay API token from ``@CryptoBot`` or ``@CryptoTestnetBot``.
        testnet: Use testnet (``https://testnet-pay.crypt.bot/api``). Defaults to ``False``.
        base_url: Custom base URL override.
        timeout: Request timeout in seconds. Defaults to ``30.0``.
        http_client: Optional preconfigured ``httpx.Client`` instance.

    Examples:
        >>> from crypto_pay import CryptoPay
        >>> with CryptoPay(token="your-token") as client:
        ...     app = client.get_me()
        ...     print(app["name"])
    """

    def __init__(
        self,
        token: str,
        *,
        testnet: bool = False,
        base_url: str | None = None,
        timeout: float = DEFAULT_TIMEOUT,
        http_client: httpx.Client | None = None,
    ) -> None:
        if not token or not token.strip():
            raise ValueError("token is required")

        default_base = TESTNET_BASE_URL if testnet else MAINNET_BASE_URL
        self._owns_client = http_client is None
        self._client = http_client or httpx.Client(
            base_url=(base_url or default_base).rstrip("/"),
            timeout=timeout,
            headers={
                "Crypto-Pay-API-Token": token.strip(),
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
        )

    def close(self) -> None:
        """Close the underlying ``httpx.Client`` if owned by this instance.

        Examples:
            >>> client = CryptoPay(token="your-token")
            >>> client.close()
        """
        if self._owns_client:
            self._client.close()

    def __enter__(self) -> "CryptoPay":
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def _request(
        self,
        method: str,
        path: str,
        *,
        json_body: dict[str, Any] | None = None,
    ) -> Any:
        try:
            response = self._client.request(method, path, json=json_body)
        except httpx.HTTPError as exc:
            raise CryptoPayError(f"HTTP request failed: {exc}") from exc

        try:
            data: Any = response.json()
        except ValueError:
            data = response.text

        if response.status_code >= 400 or not isinstance(data, dict) or data.get("ok") is not True:
            raise create_crypto_pay_error(
                status_code=response.status_code,
                data=data,
                fallback_message=f"HTTP {response.status_code}",
            )

        return data.get("result")

    @staticmethod
    def _clean(values: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in values.items() if v is not None}

    def get_me(self) -> AppInfo:
        """Test the authentication token and return basic app info (``GET /getMe``).

        Examples:
            >>> me = client.get_me()
            >>> print(me["app_id"], me["name"])
        """
        return self._request("GET", "/getMe")

    def create_invoice(
        self,
        *,
        amount: str,
        currency_type: CurrencyType | None = None,
        asset: str | None = None,
        fiat: str | None = None,
        accepted_assets: str | None = None,
        swap_to: str | None = None,
        swap_excluded_assets: str | None = None,
        description: str | None = None,
        hidden_message: str | None = None,
        paid_btn_name: PaidBtnName | None = None,
        paid_btn_url: str | None = None,
        payload: str | None = None,
        allow_comments: bool | None = None,
        allow_anonymous: bool | None = None,
        expires_in: int | None = None,
    ) -> Invoice:
        """Create a new invoice (``POST /createInvoice``).

        Examples:
            >>> inv = client.create_invoice(asset="USDT", amount="12.50", description="Order #42")
            >>> print(inv["bot_invoice_url"])
        """
        body = self._clean(
            {
                "amount": amount,
                "currency_type": currency_type,
                "asset": asset,
                "fiat": fiat,
                "accepted_assets": accepted_assets,
                "swap_to": swap_to,
                "swap_excluded_assets": swap_excluded_assets,
                "description": description,
                "hidden_message": hidden_message,
                "paid_btn_name": paid_btn_name,
                "paid_btn_url": paid_btn_url,
                "payload": payload,
                "allow_comments": allow_comments,
                "allow_anonymous": allow_anonymous,
                "expires_in": expires_in,
            }
        )
        return self._request("POST", "/createInvoice", json_body=body)

    def delete_invoice(self, invoice_id: int) -> bool:
        """Delete an invoice created by your app (``POST /deleteInvoice``).

        Examples:
            >>> client.delete_invoice(12345)
            True
        """
        return self._request("POST", "/deleteInvoice", json_body={"invoice_id": invoice_id})

    def create_check(
        self,
        *,
        asset: str,
        amount: str,
        pin_to_user_id: int | None = None,
        pin_to_username: str | None = None,
    ) -> Check:
        """Create a new check (``POST /createCheck``).

        Examples:
            >>> check = client.create_check(asset="USDT", amount="5.00")
            >>> print(check["bot_check_url"])
        """
        body = self._clean(
            {
                "asset": asset,
                "amount": amount,
                "pin_to_user_id": pin_to_user_id,
                "pin_to_username": pin_to_username,
            }
        )
        return self._request("POST", "/createCheck", json_body=body)

    def delete_check(self, check_id: int) -> bool:
        """Delete a check created by your app (``POST /deleteCheck``).

        Examples:
            >>> client.delete_check(987)
            True
        """
        return self._request("POST", "/deleteCheck", json_body={"check_id": check_id})

    def transfer(
        self,
        *,
        user_id: int,
        asset: str,
        amount: str,
        spend_id: str,
        comment: str | None = None,
        disable_send_notification: bool | None = None,
    ) -> Transfer:
        """Send coins from the app balance to a Telegram user (``POST /transfer``).

        Examples:
            >>> tx = client.transfer(
            ...     user_id=123456789, asset="USDT", amount="10.00", spend_id="payout-001"
            ... )
            >>> print(tx["transfer_id"])
        """
        body = self._clean(
            {
                "user_id": user_id,
                "asset": asset,
                "amount": amount,
                "spend_id": spend_id,
                "comment": comment,
                "disable_send_notification": disable_send_notification,
            }
        )
        return self._request("POST", "/transfer", json_body=body)

    def swap(
        self,
        *,
        source_asset: str,
        target_asset: str,
        amount: str,
        spend_id: str,
    ) -> Swap:
        """Swap one asset for another on the app balance (``POST /swap``, mainnet only).

        Examples:
            >>> sw = client.swap(
            ...     source_asset="TON", target_asset="USDT", amount="10", spend_id="swap-001"
            ... )
            >>> print(sw["swap_id"], sw["target_amount"])
        """
        return self._request(
            "POST",
            "/swap",
            json_body={
                "source_asset": source_asset,
                "target_asset": target_asset,
                "amount": amount,
                "spend_id": spend_id,
            },
        )

    def get_invoices(
        self,
        *,
        asset: str | None = None,
        fiat: str | None = None,
        invoice_ids: str | None = None,
        status: InvoiceStatus | None = None,
        offset: int | None = None,
        count: int | None = None,
    ) -> dict[str, list[Invoice]]:
        """Get a list of invoices created by your app (``POST /getInvoices``).

        Examples:
            >>> res = client.get_invoices(status="paid", count=10)
            >>> print(len(res["items"]))
        """
        body = self._clean(
            {
                "asset": asset,
                "fiat": fiat,
                "invoice_ids": invoice_ids,
                "status": status,
                "offset": offset,
                "count": count,
            }
        )
        return self._request("POST", "/getInvoices", json_body=body)

    def get_checks(
        self,
        *,
        asset: str | None = None,
        check_ids: str | None = None,
        status: CheckStatus | None = None,
        offset: int | None = None,
        count: int | None = None,
    ) -> dict[str, list[Check]]:
        """Get a list of checks created by your app (``POST /getChecks``).

        Examples:
            >>> res = client.get_checks(status="active")
            >>> print(len(res["items"]))
        """
        body = self._clean(
            {
                "asset": asset,
                "check_ids": check_ids,
                "status": status,
                "offset": offset,
                "count": count,
            }
        )
        return self._request("POST", "/getChecks", json_body=body)

    def get_transfers(
        self,
        *,
        asset: str | None = None,
        transfer_ids: str | None = None,
        spend_id: str | None = None,
        offset: int | None = None,
        count: int | None = None,
    ) -> dict[str, list[Transfer]]:
        """Get a list of transfers created by your app (``POST /getTransfers``).

        Examples:
            >>> res = client.get_transfers(asset="USDT")
            >>> print(len(res["items"]))
        """
        body = self._clean(
            {
                "asset": asset,
                "transfer_ids": transfer_ids,
                "spend_id": spend_id,
                "offset": offset,
                "count": count,
            }
        )
        return self._request("POST", "/getTransfers", json_body=body)

    def get_balance(self) -> list[Balance]:
        """Get balances of your app (``GET /getBalance``).

        Examples:
            >>> balances = client.get_balance()
            >>> print(balances)
        """
        return self._request("GET", "/getBalance")

    def get_exchange_rates(self) -> list[ExchangeRate]:
        """Get exchange rates of supported currencies (``GET /getExchangeRates``).

        Examples:
            >>> rates = client.get_exchange_rates()
            >>> print(rates[0])
        """
        return self._request("GET", "/getExchangeRates")

    def get_currencies(self) -> list[Currency]:
        """Get a list of supported fiat and crypto currencies (``GET /getCurrencies``).

        Examples:
            >>> currencies = client.get_currencies()
            >>> print([c["code"] for c in currencies])
        """
        return self._request("GET", "/getCurrencies")

    def get_stats(
        self,
        *,
        start_at: str | None = None,
        end_at: str | None = None,
    ) -> AppStats:
        """Get application statistics (``POST /getStats``).

        Examples:
            >>> stats = client.get_stats()
            >>> print(stats["volume"], stats["paid_invoice_count"])
        """
        body = self._clean({"start_at": start_at, "end_at": end_at})
        return self._request("POST", "/getStats", json_body=body)
