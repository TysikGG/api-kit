"""Synchronous Python client for the AnyMessage API."""

from __future__ import annotations

import json
import os
from collections.abc import Sequence
from typing import Any

import httpx

from .errors import (
    AnyMessageAuthError,
    AnyMessageError,
    AnyMessageValidationError,
    create_anymessage_error,
)
from .types import (
    EmailMessage,
    EmailOrder,
    LongliveDomainQuantity,
    LongliveHistoryItem,
    LongliveLastMessage,
    LongliveMessageItem,
    LongliveOrderResponse,
    RatioItem,
    StatusResponse,
)

DEFAULT_BASE_URL = "https://api.anymessage.shop"


class AnyMessage:
    """Synchronous client for the AnyMessage email activation API.

    Supports both short-term email activations and long-term IMAP mailboxes.

    Examples:
        >>> from anymessage import AnyMessage
        >>> with AnyMessage("your-api-token") as client:
        ...     balance = client.get_balance()
    """

    def __init__(
        self,
        token: str | None = None,
        *,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = 30.0,
        user_agent: str = "anymessage-py/0.1.0",
        client: httpx.Client | None = None,
    ) -> None:
        resolved_token = (
            token
            or os.environ.get("ANYMESSAGE_TOKEN")
            or os.environ.get("ANYMESSAGE_API_TOKEN")
            or ""
        ).strip()

        if not resolved_token:
            raise AnyMessageAuthError("API token is required")

        self._token = resolved_token
        self._owns_client = client is None
        self._client = client or httpx.Client(
            base_url=base_url.rstrip("/"),
            timeout=timeout,
            headers={
                "User-Agent": user_agent,
                "Accept": "application/json, text/html",
            },
        )

    def __enter__(self) -> AnyMessage:
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def close(self) -> None:
        """Close the underlying HTTP client if owned by this instance."""
        if self._owns_client:
            self._client.close()

    def _get(
        self,
        path: str,
        params: dict[str, Any] | None = None,
        *,
        allow_raw_string: bool = False,
    ) -> Any:
        query: dict[str, Any] = {"token": self._token}
        if params:
            for key, value in params.items():
                if value is not None:
                    query[key] = value

        try:
            response = self._client.get(path, params=query)
        except httpx.HTTPError as exc:
            raise AnyMessageError(str(exc)) from exc

        text = response.text
        stripped = text.strip()
        data: Any = None
        parsed_json = False

        if stripped.startswith("{") or stripped.startswith("["):
            try:
                data = json.loads(stripped)
                parsed_json = True
            except ValueError:
                parsed_json = False

        if response.status_code >= 400:
            raise create_anymessage_error(
                data if parsed_json else text,
                status_code=response.status_code,
                fallback_message=f"HTTP {response.status_code}",
            )

        if not parsed_json:
            if allow_raw_string:
                return text
            raise AnyMessageError(
                "Unexpected non-JSON response from AnyMessage API",
                status_code=response.status_code,
                response_body=text,
            )

        if isinstance(data, dict) and data.get("status") == "error":
            raise create_anymessage_error(data, status_code=response.status_code)

        return data

    # =========================================================================
    # Short-term emails & account
    # =========================================================================

    def get_balance(self) -> float:
        """Retrieve the current account balance.

        Returns:
            Current account balance as a float.

        Examples:
            >>> balance = client.get_balance()
            >>> print(balance)
        """
        res = self._get("/user/balance")
        try:
            return float(res["balance"])
        except (KeyError, TypeError, ValueError) as exc:
            raise AnyMessageError("Invalid balance value in response", response_body=res) from exc

    def get_email_quantity(self, site: str) -> dict[str, Any]:
        """Retrieve available short-term email domains and quantities for a site.

        Args:
            site: Target site domain, e.g. ``"instagram.com"``.

        Returns:
            Mapping of email domains to availability/pricing details.

        Examples:
            >>> stock = client.get_email_quantity("instagram.com")
        """
        res = self._get("/email/quantity", {"site": site})
        return dict(res.get("data", {}))

    def order_email(
        self,
        site: str,
        domain: str | Sequence[str],
        *,
        regex: str | None = None,
        subject: str | None = None,
    ) -> EmailOrder:
        """Order a short-term email address for a target site.

        Args:
            site: Target site domain, e.g. ``"instagram.com"``.
            domain: Mail domain, aggregator word, or sequence of domains/aggregator words.
            regex: Optional regular expression to filter incoming messages.
            subject: Optional subject filter for incoming messages.

        Returns:
            Ordered activation ID and email address.

        Examples:
            >>> order = client.order_email("instagram.com", ["mailcom", "gmx"])
            >>> print(order["id"], order["email"])
        """
        domain_str = domain if isinstance(domain, str) else ",".join(domain)
        return self._get(
            "/email/order",
            {
                "site": site,
                "domain": domain_str,
                "regex": regex,
                "subject": subject,
            },
        )

    def get_message(self, id: str | int, *, preview: bool = False) -> EmailMessage | str:
        """Retrieve an incoming message for a short-term email activation.

        Raises :class:`AnyMessageWaitMessageError` if the email has not arrived yet.

        Args:
            id: Activation ID.
            preview: When ``True``, returns raw HTML string instead of JSON.

        Returns:
            JSON :class:`EmailMessage` dict by default, or raw HTML string when ``preview=True``.

        Examples:
            >>> msg = client.get_message("1001")
            >>> html = client.get_message("1001", preview=True)
        """
        params: dict[str, Any] = {"id": id}
        if preview:
            params["preview"] = 1
        return self._get("/email/getmessage", params, allow_raw_string=preview)

    def reorder_email(
        self,
        *,
        id: str | int | None = None,
        email: str | None = None,
        site: str | None = None,
    ) -> EmailOrder:
        """Reorder a previously used short-term email address.

        Provide either ``id``, or both ``email`` and ``site``.

        Args:
            id: Previous activation ID.
            email: Previously ordered email address.
            site: Target site domain.

        Returns:
            New activation ID and email address.

        Examples:
            >>> order = client.reorder_email(id="1001")
            >>> order = client.reorder_email(email="test@gmx.com", site="instagram.com")
        """
        if id is not None:
            return self._get("/email/reorder", {"id": id})
        if email and site:
            return self._get("/email/reorder", {"email": email, "site": site})
        raise AnyMessageValidationError("Either id or both email and site must be provided")

    def cancel_email(self, id: str | int) -> StatusResponse:
        """Cancel an active short-term email activation.

        Args:
            id: Activation ID to cancel.

        Returns:
            Cancellation status response.

        Examples:
            >>> res = client.cancel_email("1001")
        """
        return self._get("/email/cancel", {"id": id})

    def get_ratio(self, *, full: bool = False) -> list[RatioItem]:
        """Retrieve activation rate statistics per ``(site, domain)`` pair.

        Args:
            full: When ``True``, includes all entries instead of only values ``>= 0.5``.

        Returns:
            List of activation rate statistics.

        Examples:
            >>> ratios = client.get_ratio(full=True)
        """
        params = {"full": ""} if full else None
        res = self._get("/user/getratio", params)
        return list(res.get("data", []))

    def enable_block_ratio(self) -> StatusResponse:
        """Enable automatic blocking when cancel ratio reaches 0.6 or higher.

        Returns:
            Status response.

        Examples:
            >>> client.enable_block_ratio()
        """
        return self._get("/user/enableBlockRatio")

    def disable_block_ratio(self) -> StatusResponse:
        """Disable automatic blocking by activation rate.

        Returns:
            Status response.

        Examples:
            >>> client.disable_block_ratio()
        """
        return self._get("/user/disableBlockRatio")

    # =========================================================================
    # Long-term emails (longlive-email)
    # =========================================================================

    def get_longlive_quantity(self, site: str) -> dict[str, LongliveDomainQuantity]:
        """Retrieve available domains, stock counts, and prices for long-term emails.

        Args:
            site: Target site domain, e.g. ``"instagram.com"``.

        Returns:
            Map of mail domain to ``{"count": int, "price": float}``.

        Examples:
            >>> stock = client.get_longlive_quantity("instagram.com")
        """
        res = self._get("/longlive-email/quantity", {"site": site})
        return dict(res.get("data", {}))

    def order_longlive_email(
        self,
        site: str,
        domain: str,
        *,
        count: int | None = None,
    ) -> LongliveOrderResponse:
        """Purchase one or more long-term emails (up to 1000 per request).

        Args:
            site: Target site domain, e.g. ``"instagram.com"``.
            domain: Mailbox domain to purchase, e.g. ``"hotmail.com"``.
            count: Optional number of mailboxes to purchase (1 to 1000).

        Returns:
            Purchased mailboxes with IMAP credentials and total price.

        Examples:
            >>> order = client.order_longlive_email("instagram.com", "hotmail.com", count=5)
        """
        return self._get(
            "/longlive-email/order",
            {"site": site, "domain": domain, "count": count},
        )

    def get_longlive_history(
        self,
        *,
        offset: int | None = None,
        limit: int | None = None,
    ) -> dict[str, list[LongliveHistoryItem]]:
        """Retrieve order history for long-term email activations.

        Args:
            offset: Optional pagination offset.
            limit: Optional maximum number of records.

        Returns:
            Map of activation ID to history item list.

        Examples:
            >>> history = client.get_longlive_history(offset=0, limit=10)
        """
        res = self._get("/longlive-email/history", {"offset": offset, "limit": limit})
        return dict(res.get("data", {}))

    def get_longlive_last_messages(
        self,
        id: str | int,
        *,
        subject: str | None = None,
    ) -> list[LongliveLastMessage]:
        """Retrieve messages received in the last 40 minutes for a long-term activation.

        Args:
            id: Activation ID.
            subject: Optional subject filter.

        Returns:
            List of recent messages.

        Examples:
            >>> messages = client.get_longlive_last_messages(124)
        """
        res = self._get(
            "/longlive-email/getlastmessages",
            {"id": id, "subject": subject},
        )
        return list(res.get("data", []))

    def get_longlive_messages(
        self,
        id: str | int,
        *,
        created_at: int | None = None,
        subject: str | None = None,
    ) -> list[LongliveMessageItem]:
        """Retrieve all messages for a long-term activation.

        Args:
            id: Activation ID.
            created_at: Optional starting Unix timestamp.
            subject: Optional subject filter.

        Returns:
            List of message/activation entries.

        Examples:
            >>> messages = client.get_longlive_messages(124)
        """
        res = self._get(
            "/longlive-email/getmessages",
            {"id": id, "created_at": created_at, "subject": subject},
        )
        return list(res.get("data", []))

    def find_longlive_email(self, email: str) -> list[LongliveMessageItem]:
        """Search for a previously purchased long-term email by address.

        Args:
            email: Email address to look up, e.g. ``"example@outlook.com"``.

        Returns:
            Matching long-term email entries, or an empty list if not found.

        Examples:
            >>> found = client.find_longlive_email("example@outlook.com")
        """
        res = self._get("/longlive-email/findemail", {"email": email})
        if isinstance(res, list):
            return res
        return list(res.get("data", []))
