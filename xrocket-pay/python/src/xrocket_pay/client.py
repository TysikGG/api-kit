import hashlib
import hmac
import time
from collections.abc import Mapping
from typing import Any
from urllib.parse import quote

import httpx

from .errors import XRocketPayError, create_xrocket_pay_error
from .types import XRocketPayload

MAINNET_BASE_URL = "https://pay.api.xrocket.exchange"
TESTNET_BASE_URL = "https://pay.api.testnet.xrocket.exchange"
DEFAULT_TIMEOUT = 30.0
DEFAULT_TOLERANCE_MS = 5 * 60 * 1000


def verify_webhook_signature(
    webhook_secret: str,
    raw_body: str | bytes,
    headers: Mapping[str, str],
    *,
    tolerance_ms: int = DEFAULT_TOLERANCE_MS,
    now_ms: int | None = None,
) -> bool:
    """Verify an incoming xRocket Pay v1 webhook signature.

    Computes ``HMAC_SHA256(webhook_secret, f"{timestamp}.{raw_body}")`` in hex and checks
    ``Signature-Version == "v1"`` plus replay window tolerance.

    Args:
        webhook_secret: Dedicated webhook secret from your xRocket Pay app settings.
        raw_body: Exact raw request body bytes or UTF-8 string received over the wire.
        headers: HTTP request headers mapping.
        tolerance_ms: Maximum allowed age/skew in milliseconds (default 5 minutes).
        now_ms: Optional override for the current Unix timestamp in milliseconds.

    Returns:
        ``True`` if the signature and timestamp are valid, otherwise ``False``.

    Examples:
        >>> import hashlib, hmac
        >>> from xrocket_pay import verify_webhook_signature
        >>> body = '{"event":"invoice_paid"}'
        >>> ts = "1761724800000"
        >>> sig = hmac.new(b"sec", f"{ts}.{body}".encode(), hashlib.sha256).hexdigest()
        >>> verify_webhook_signature(
        ...     "sec", body,
        ...     {"Signature": sig, "Signature-Version": "v1", "Signature-Timestamp": ts},
        ...     now_ms=1761724801000,
        ... )
        True
    """
    if not webhook_secret:
        return False

    norm = {k.lower(): v for k, v in headers.items()}
    signature = norm.get("signature")
    version = norm.get("signature-version")
    timestamp = norm.get("signature-timestamp")

    if not signature or version != "v1" or not timestamp:
        return False

    try:
        ts_ms = int(timestamp)
    except ValueError:
        return False

    current = now_ms if now_ms is not None else int(time.time() * 1000)
    if abs(current - ts_ms) > tolerance_ms:
        return False

    body_str = raw_body.decode("utf-8") if isinstance(raw_body, bytes) else raw_body
    signed = f"{timestamp}.{body_str}".encode()
    expected = hmac.new(webhook_secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


class XRocketPay:
    """Synchronous client for the xRocket Pay API v1.

    Args:
        token: Bearer API token from ``@xRocket``. Optional for public endpoints.
        testnet: Use testnet (``https://pay.api.testnet.xrocket.exchange``). Defaults to ``False``.
        base_url: Custom base URL override.
        timeout: Request timeout in seconds. Defaults to ``30.0``.
        http_client: Optional preconfigured ``httpx.Client`` instance.

    Examples:
        >>> from xrocket_pay import XRocketPay
        >>> with XRocketPay(token="your-token") as client:
        ...     currencies = client.get_currencies()
        ...     print(currencies)
    """

    def __init__(
        self,
        token: str | None = None,
        *,
        testnet: bool = False,
        base_url: str | None = None,
        timeout: float = DEFAULT_TIMEOUT,
        http_client: httpx.Client | None = None,
    ) -> None:
        default_base = TESTNET_BASE_URL if testnet else MAINNET_BASE_URL
        headers = {"Accept": "application/json", "Content-Type": "application/json"}
        if token and token.strip():
            headers["Authorization"] = f"Bearer {token.strip()}"

        self._owns_client = http_client is None
        self._client = http_client or httpx.Client(
            base_url=(base_url or default_base).rstrip("/"),
            timeout=timeout,
            headers=headers,
        )

    def close(self) -> None:
        """Close the underlying ``httpx.Client`` if owned by this instance.

        Examples:
            >>> client = XRocketPay()
            >>> client.close()
        """
        if self._owns_client:
            self._client.close()

    def __enter__(self) -> "XRocketPay":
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
        query = {k: v for k, v in (params or {}).items() if v is not None}
        try:
            response = self._client.request(method, path, params=query or None, json=json_body)
        except httpx.HTTPError as exc:
            raise XRocketPayError(f"HTTP request failed: {exc}") from exc

        try:
            data: Any = response.json()
        except ValueError:
            data = response.text

        if response.status_code >= 400:
            raise create_xrocket_pay_error(
                status_code=response.status_code,
                data=data,
                fallback_message=f"HTTP {response.status_code}",
            )
        return data

    # ---- App & Public ----

    def health(self) -> XRocketPayload:
        """Check API health (``GET /health``).

        Examples:
            >>> client.health()
        """
        return self._request("GET", "/health")

    def get_app_info(self) -> XRocketPayload:
        """Get information about your application (``GET /api/v1/app-info``).

        Examples:
            >>> client.get_app_info()
        """
        return self._request("GET", "/api/v1/app-info")

    def get_balances(self) -> XRocketPayload:
        """Get balances of your application (``GET /api/v1/balances``).

        Examples:
            >>> client.get_balances()
        """
        return self._request("GET", "/api/v1/balances")

    def get_currencies(self, *, kind: str | None = None) -> XRocketPayload:
        """Get available currencies (``GET /api/v1/currencies``).

        Examples:
            >>> client.get_currencies(kind="crypto")
        """
        return self._request("GET", "/api/v1/currencies", params={"kind": kind})

    def get_rates(
        self,
        *,
        base: str | None = None,
        assets: str | None = None,
    ) -> XRocketPayload:
        """Get currency exchange rates (``GET /api/v1/rates``).

        Examples:
            >>> client.get_rates(base="USD", assets="TON,USDT")
        """
        return self._request("GET", "/api/v1/rates", params={"base": base, "assets": assets})

    # ---- Invoices ----

    def create_invoice(self, body: XRocketPayload) -> XRocketPayload:
        """Create an invoice (``POST /api/v1/invoices``).

        Examples:
            >>> client.create_invoice({"priceAmount": "10", "priceCurrency": "USDT"})
        """
        return self._request("POST", "/api/v1/invoices", json_body=body)

    def get_invoices(self, params: XRocketPayload | None = None) -> XRocketPayload:
        """Get list of invoices (``GET /api/v1/invoices``).

        Examples:
            >>> client.get_invoices()
        """
        return self._request("GET", "/api/v1/invoices", params=params)

    def get_invoice(
        self,
        *,
        invoice_id: str | int | None = None,
        client_invoice_id: str | None = None,
    ) -> XRocketPayload:
        """Get invoice info (``GET /api/v1/invoice``).

        Examples:
            >>> client.get_invoice(invoice_id="inv_123")
        """
        return self._request(
            "GET",
            "/api/v1/invoice",
            params={"invoiceId": invoice_id, "clientInvoiceId": client_invoice_id},
        )

    def delete_invoice(
        self,
        *,
        invoice_id: str | int | None = None,
        client_invoice_id: str | None = None,
    ) -> XRocketPayload:
        """Delete an invoice (``DELETE /api/v1/invoice``).

        Examples:
            >>> client.delete_invoice(invoice_id="inv_123")
        """
        return self._request(
            "DELETE",
            "/api/v1/invoice",
            params={"invoiceId": invoice_id, "clientInvoiceId": client_invoice_id},
        )

    def get_invoice_payments(
        self,
        *,
        invoice_id: str | int | None = None,
        client_invoice_id: str | None = None,
    ) -> XRocketPayload:
        """Get invoice payments (``GET /api/v1/invoice/payments``).

        Examples:
            >>> client.get_invoice_payments(invoice_id="inv_123")
        """
        return self._request(
            "GET",
            "/api/v1/invoice/payments",
            params={"invoiceId": invoice_id, "clientInvoiceId": client_invoice_id},
        )

    def create_invoice_payment_address(
        self,
        pay_network: str,
        *,
        invoice_id: str | int | None = None,
        client_invoice_id: str | None = None,
    ) -> XRocketPayload:
        """Create a payment address for an invoice (``POST /api/v1/invoices/payments/address``).

        Examples:
            >>> client.create_invoice_payment_address("TON", invoice_id="inv_123")
        """
        return self._request(
            "POST",
            "/api/v1/invoices/payments/address",
            params={"invoiceId": invoice_id, "clientInvoiceId": client_invoice_id},
            json_body={"payNetwork": pay_network},
        )

    # ---- Personal Cheques ----

    def create_personal_cheque(self, body: XRocketPayload) -> XRocketPayload:
        """Create a personal cheque (``POST /api/v1/personal-cheques``).

        Examples:
            >>> client.create_personal_cheque({"asset": "USDT", "amount": "5.00"})
        """
        return self._request("POST", "/api/v1/personal-cheques", json_body=body)

    def get_personal_cheques(self, params: XRocketPayload | None = None) -> XRocketPayload:
        """Get list of personal cheques (``GET /api/v1/personal-cheques``).

        Examples:
            >>> client.get_personal_cheques()
        """
        return self._request("GET", "/api/v1/personal-cheques", params=params)

    def get_personal_cheque(self, params: XRocketPayload) -> XRocketPayload:
        """Get personal cheque info (``GET /api/v1/personal-cheque``).

        Examples:
            >>> client.get_personal_cheque({"id": "pc_123"})
        """
        return self._request("GET", "/api/v1/personal-cheque", params=params)

    def update_personal_cheque(self, body: XRocketPayload) -> XRocketPayload:
        """Update a personal cheque (``PUT /api/v1/personal-cheques``).

        Examples:
            >>> client.update_personal_cheque({"id": "pc_123", "description": "Updated"})
        """
        return self._request("PUT", "/api/v1/personal-cheques", json_body=body)

    def delete_personal_cheque(self, params: XRocketPayload) -> XRocketPayload:
        """Delete a personal cheque (``DELETE /api/v1/personal-cheques``).

        Examples:
            >>> client.delete_personal_cheque({"id": "pc_123"})
        """
        return self._request("DELETE", "/api/v1/personal-cheques", params=params)

    # ---- Multi-Cheques ----

    def create_multi_cheque(self, body: XRocketPayload) -> XRocketPayload:
        """Create a multi-cheque (``POST /api/v1/multi-cheques``).

        Examples:
            >>> client.create_multi_cheque({"asset": "USDT", "amountPerUser": "1", "users": 5})
        """
        return self._request("POST", "/api/v1/multi-cheques", json_body=body)

    def get_multi_cheques(self, params: XRocketPayload | None = None) -> XRocketPayload:
        """Get list of multi-cheques (``GET /api/v1/multi-cheques``).

        Examples:
            >>> client.get_multi_cheques()
        """
        return self._request("GET", "/api/v1/multi-cheques", params=params)

    def get_multi_cheque(self, params: XRocketPayload) -> XRocketPayload:
        """Get multi-cheque info (``GET /api/v1/multi-cheque``).

        Examples:
            >>> client.get_multi_cheque({"id": "mc_123"})
        """
        return self._request("GET", "/api/v1/multi-cheque", params=params)

    def update_multi_cheque(self, body: XRocketPayload) -> XRocketPayload:
        """Update a multi-cheque (``PUT /api/v1/multi-cheques``).

        Examples:
            >>> client.update_multi_cheque({"id": "mc_123", "description": "Updated"})
        """
        return self._request("PUT", "/api/v1/multi-cheques", json_body=body)

    def delete_multi_cheque(self, params: XRocketPayload) -> XRocketPayload:
        """Delete a multi-cheque (``DELETE /api/v1/multi-cheques``).

        Examples:
            >>> client.delete_multi_cheque({"id": "mc_123"})
        """
        return self._request("DELETE", "/api/v1/multi-cheques", params=params)

    # ---- Payouts ----

    def create_payout(self, body: XRocketPayload) -> XRocketPayload:
        """Create a payout to a user (``POST /api/v1/payouts``).

        Examples:
            >>> client.create_payout(
            ...     {"target": "123", "targetType": "telegram_user_id",
            ...      "asset": "USDT", "amount": "1"}
            ... )
        """
        return self._request("POST", "/api/v1/payouts", json_body=body)

    def get_payouts(self, params: XRocketPayload | None = None) -> XRocketPayload:
        """Get payouts list (``GET /api/v1/payouts``).

        Examples:
            >>> client.get_payouts()
        """
        return self._request("GET", "/api/v1/payouts", params=params)

    def get_payout(self, params: XRocketPayload) -> XRocketPayload:
        """Get payout info (``GET /api/v1/payout``).

        Examples:
            >>> client.get_payout({"id": "po_123"})
        """
        return self._request("GET", "/api/v1/payout", params=params)

    def create_mass_payouts(self, body: XRocketPayload) -> XRocketPayload:
        """Create mass payouts (``POST /api/v1/mass-payouts``).

        Examples:
            >>> client.create_mass_payouts(
            ...     {"asset": "USDT", "payouts": [{"target": "123", "amount": "1"}]}
            ... )
        """
        return self._request("POST", "/api/v1/mass-payouts", json_body=body)

    # ---- Withdrawals ----

    def create_withdrawal(self, body: XRocketPayload) -> XRocketPayload:
        """Withdraw funds to an external wallet (``POST /api/v1/withdrawals``).

        Examples:
            >>> client.create_withdrawal(
            ...     {"network": "TON", "address": "EQ...", "asset": "USDT", "amount": "5"}
            ... )
        """
        return self._request("POST", "/api/v1/withdrawals", json_body=body)

    def get_withdrawals(self, params: XRocketPayload | None = None) -> XRocketPayload:
        """Get application withdrawals (``GET /api/v1/withdrawals``).

        Examples:
            >>> client.get_withdrawals()
        """
        return self._request("GET", "/api/v1/withdrawals", params=params)

    def get_withdrawal(self, params: XRocketPayload) -> XRocketPayload:
        """Get withdrawal info (``GET /api/v1/withdrawal``).

        Examples:
            >>> client.get_withdrawal({"id": "wd_123"})
        """
        return self._request("GET", "/api/v1/withdrawal", params=params)

    def get_withdrawal_quotas(self, params: XRocketPayload | None = None) -> XRocketPayload:
        """Get withdrawal quotas (``GET /api/v1/withdrawal-quotas``).

        Examples:
            >>> client.get_withdrawal_quotas()
        """
        return self._request("GET", "/api/v1/withdrawal-quotas", params=params)

    def create_withdrawal_link(self, body: XRocketPayload) -> XRocketPayload:
        """Create a withdrawal link (``POST /api/v1/withdrawal-link``).

        Examples:
            >>> client.create_withdrawal_link(
            ...     {"network": "TON", "address": "EQ...", "asset": "USDT", "amount": "5"}
            ... )
        """
        return self._request("POST", "/api/v1/withdrawal-link", json_body=body)

    # ---- Swaps ----

    def create_swap(self, body: XRocketPayload) -> XRocketPayload:
        """Create a swap (``POST /api/v1/swap``).

        Examples:
            >>> client.create_swap({"fromAsset": "USDT", "toAsset": "TON", "amount": "10"})
        """
        return self._request("POST", "/api/v1/swap", json_body=body)

    def estimate_swap(self, body: XRocketPayload) -> XRocketPayload:
        """Estimate a swap without executing it (``POST /api/v1/swap/estimate``).

        Examples:
            >>> client.estimate_swap({"fromAsset": "USDT", "toAsset": "TON", "amount": "10"})
        """
        return self._request("POST", "/api/v1/swap/estimate", json_body=body)

    def get_swaps(self, params: XRocketPayload | None = None) -> XRocketPayload:
        """Get list of swaps (``GET /api/v1/swaps``).

        Examples:
            >>> client.get_swaps()
        """
        return self._request("GET", "/api/v1/swaps", params=params)

    def get_swap(self, swap_id: str) -> XRocketPayload:
        """Get swap info by ID (``GET /api/v1/swap/{id}``).

        Examples:
            >>> client.get_swap("sw_123")
        """
        return self._request("GET", f"/api/v1/swap/{quote(swap_id, safe='')}")

    def get_swap_assets_in(self, *, asset_out: str | None = None) -> XRocketPayload:
        """Get available input assets for swaps (``GET /api/v1/swap/assets-in``).

        Examples:
            >>> client.get_swap_assets_in(asset_out="TON")
        """
        return self._request("GET", "/api/v1/swap/assets-in", params={"assetOut": asset_out})

    def get_swap_assets_out(self, *, asset_in: str | None = None) -> XRocketPayload:
        """Get available output assets for swaps (``GET /api/v1/swap/assets-out``).

        Examples:
            >>> client.get_swap_assets_out(asset_in="USDT")
        """
        return self._request("GET", "/api/v1/swap/assets-out", params={"assetIn": asset_in})

    def get_swap_params(self, *, asset_in: str, asset_out: str) -> XRocketPayload:
        """Get swap route params and min/max limits (``GET /api/v1/swap/params``).

        Examples:
            >>> client.get_swap_params(asset_in="USDT", asset_out="TON")
        """
        return self._request(
            "GET",
            "/api/v1/swap/params",
            params={"assetIn": asset_in, "assetOut": asset_out},
        )
