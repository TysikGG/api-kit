import hmac
from typing import Any

import httpx

from .errors import LztMarketError, create_lzt_market_error
from .types import (
    CurrenciesResponse,
    InvoiceResponse,
    ListInvoicesResponse,
    LztCurrency,
    LztInvoiceStatus,
)

DEFAULT_BASE_URL = "https://api.lzt.market"
DEFAULT_TIMEOUT = 30.0


def verify_webhook_secret(header_value: str | None, merchant_token: str) -> bool:
    """Verify the ``x-secret-key`` header of an incoming Lolzteam Market invoice webhook.

    Uses constant-time comparison to guard against timing attacks.

    Args:
        header_value: Value of the ``x-secret-key`` HTTP header.
        merchant_token: Your merchant token from Lolzteam Market.

    Returns:
        ``True`` if the header matches ``merchant_token``, otherwise ``False``.

    Examples:
        >>> from lzt_market import verify_webhook_secret
        >>> verify_webhook_secret("my-secret", "my-secret")
        True
    """
    if not header_value or not merchant_token:
        return False
    return hmac.compare_digest(header_value.encode("utf-8"), merchant_token.encode("utf-8"))


class LztMarket:
    """Synchronous client for the Lolzteam Market Invoice API.

    Args:
        token: Lolzteam Market Bearer access token.
        base_url: Base API URL. Defaults to ``https://api.lzt.market``.
        timeout: Request timeout in seconds. Defaults to ``30.0``.
        locale: Optional ISO 639-1 locale query parameter (e.g. ``"en"``, ``"ru"``).
        http_client: Optional preconfigured ``httpx.Client`` instance.

    Examples:
        >>> from lzt_market import LztMarket
        >>> client = LztMarket(token="your-token")
        >>> currencies = client.get_currencies()
        >>> print(currencies["visitorCurrency"])
    """

    def __init__(
        self,
        token: str,
        *,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = DEFAULT_TIMEOUT,
        locale: str | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        if not token or not token.strip():
            raise ValueError("token is required")

        self._locale = locale
        self._owns_client = http_client is None
        self._client = http_client or httpx.Client(
            base_url=base_url.rstrip("/"),
            timeout=timeout,
            headers={
                "Authorization": f"Bearer {token.strip()}",
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
        )

    def close(self) -> None:
        """Close the underlying ``httpx.Client`` if owned by this instance.

        Examples:
            >>> client = LztMarket(token="your-token")
            >>> client.close()
        """
        if self._owns_client:
            self._client.close()

    def __enter__(self) -> "LztMarket":
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: dict[str, Any] | None = None,
    ) -> Any:
        query: dict[str, Any] = {k: v for k, v in (params or {}).items() if v is not None}
        if self._locale is not None and "locale" not in query:
            query["locale"] = self._locale

        try:
            response = self._client.request(
                method,
                path,
                params=query or None,
                json=json_body,
            )
        except httpx.HTTPError as exc:
            raise LztMarketError(f"HTTP request failed: {exc}") from exc

        reset_header = response.headers.get("x-ratelimit-reset")
        try:
            data: Any = response.json()
        except ValueError:
            data = response.text

        if response.status_code >= 400:
            raise create_lzt_market_error(
                status_code=response.status_code,
                data=data,
                fallback_message=f"HTTP {response.status_code}",
                rate_limit_reset_header=reset_header,
            )

        if isinstance(data, dict) and isinstance(data.get("errors"), list) and data["errors"]:
            raise create_lzt_market_error(
                status_code=response.status_code,
                data=data,
                fallback_message="Lolzteam Market API error",
                rate_limit_reset_header=reset_header,
            )

        return data

    def create_invoice(
        self,
        *,
        currency: LztCurrency,
        amount: float,
        payment_id: str,
        comment: str,
        url_success: str,
        merchant_id: int,
        url_callback: str | None = None,
        required_telegram_id: int | None = None,
        required_telegram_username: str | None = None,
        lifetime: int | None = None,
        additional_data: str | None = None,
        is_test: bool | None = None,
    ) -> InvoiceResponse:
        """Create a new merchant invoice (``POST /invoice``).

        Required scope: ``invoice``.

        Args:
            currency: Currency code (e.g. ``"rub"``, ``"usd"``).
            amount: Invoice amount (minimum 0).
            payment_id: Unique payment ID in your system.
            comment: Publicly visible comment for the invoice.
            url_success: URL to redirect after successful payment.
            merchant_id: Your merchant ID.
            url_callback: Optional webhook URL for payment notifications.
            required_telegram_id: Optional Telegram User ID.
            required_telegram_username: Optional Telegram username (including ``@``).
            lifetime: Optional invoice lifetime in seconds (300 to 43200, default 3600).
            additional_data: Optional custom string data for your reference.
            is_test: Create a test invoice if ``True``.

        Returns:
            API response containing ``invoice`` and ``system_info``.

        Examples:
            >>> res = client.create_invoice(
            ...     currency="rub",
            ...     amount=500,
            ...     payment_id="order-12345",
            ...     comment="Order #12345",
            ...     url_success="https://example.com/success",
            ...     url_callback="https://example.com/webhook",
            ...     merchant_id=123,
            ... )
            >>> print(res["invoice"]["url"])
        """
        body: dict[str, Any] = {
            "currency": currency,
            "amount": amount,
            "payment_id": payment_id,
            "comment": comment,
            "url_success": url_success,
            "merchant_id": merchant_id,
        }
        optional: dict[str, Any] = {
            "url_callback": url_callback,
            "required_telegram_id": required_telegram_id,
            "required_telegram_username": required_telegram_username,
            "lifetime": lifetime,
            "additional_data": additional_data,
            "is_test": is_test,
        }
        for key, value in optional.items():
            if value is not None:
                body[key] = value

        return self._request("POST", "/invoice", json_body=body)

    def get_invoice(
        self,
        *,
        invoice_id: int | None = None,
        payment_id: str | None = None,
    ) -> InvoiceResponse:
        """Retrieve a single invoice by ``invoice_id`` or ``payment_id`` (``GET /invoice``).

        Required scope: ``invoice``.

        Args:
            invoice_id: Invoice ID.
            payment_id: Payment ID in your system.

        Returns:
            API response containing ``invoice`` and ``system_info``.

        Examples:
            >>> res = client.get_invoice(invoice_id=12345)
            >>> print(res["invoice"]["status"])
        """
        if invoice_id is None and payment_id is None:
            raise ValueError("Either invoice_id or payment_id must be provided")

        return self._request(
            "GET",
            "/invoice",
            params={"invoice_id": invoice_id, "payment_id": payment_id},
        )

    def list_invoices(
        self,
        *,
        page: int | None = None,
        currency: LztCurrency | None = None,
        status: LztInvoiceStatus | None = None,
        amount: float | None = None,
        merchant_id: int | None = None,
    ) -> ListInvoicesResponse:
        """List invoices with optional filters (``GET /invoice/list``).

        Required scope: ``invoice``.

        Args:
            page: Page number (minimum 1).
            currency: Filter by invoice currency.
            status: Filter by status (``"paid"`` or ``"not_paid"``).
            amount: Filter by invoice amount.
            merchant_id: Filter by merchant ID.

        Returns:
            API response containing ``invoices``, ``count``, ``page``, ``perPage``,
            and ``system_info``.

        Examples:
            >>> res = client.list_invoices(status="paid", page=1)
            >>> print(res["count"], len(res["invoices"]))
        """
        return self._request(
            "GET",
            "/invoice/list",
            params={
                "page": page,
                "currency": currency,
                "status": status,
                "amount": amount,
                "merchant_id": merchant_id,
            },
        )

    def refund_invoice(self, invoice_id: int) -> InvoiceResponse:
        """Refund a paid invoice (``POST /invoice/refund``).

        Required scope: ``invoice``.

        Args:
            invoice_id: Invoice ID to refund.

        Returns:
            API response containing ``invoice`` and ``system_info``.

        Examples:
            >>> res = client.refund_invoice(12345)
            >>> print(res["invoice"]["status"])
        """
        return self._request("POST", "/invoice/refund", json_body={"invoice_id": invoice_id})

    def get_balances(self) -> dict[str, Any]:
        """Return the list of balances available for exchange (``GET /balance/exchange``).

        Returns:
            API response containing ``from``, ``to``, and ``system_info``.

        Examples:
            >>> balances = client.get_balances()
            >>> print(balances["from"]["balance"])
        """
        return self._request("GET", "/balance/exchange")

    def get_currencies(self) -> CurrenciesResponse:
        """Return the currency list and exchange rates (``GET /currency``).

        Returns:
            API response containing ``currencies``, ``lastUpdate``, ``visitorCurrency``,
            and ``system_info``.

        Examples:
            >>> data = client.get_currencies()
            >>> print(data["currencies"]["USD"])
        """
        return self._request("GET", "/currency")
