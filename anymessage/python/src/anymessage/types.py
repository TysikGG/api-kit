"""Type definitions for the AnyMessage API client."""

from __future__ import annotations

from typing import Any, TypedDict


class StatusResponse(TypedDict, total=False):
    """Generic status response returned by action endpoints."""

    status: str
    value: str


class EmailOrder(TypedDict):
    """Response returned when ordering or reordering a short-term email."""

    status: str
    id: str
    email: str


class EmailMessage(TypedDict):
    """JSON response returned by ``getmessage`` when ``preview`` is not enabled."""

    status: str
    value: str | None
    message: str


class RatioItem(TypedDict):
    """Activation rate entry for a ``(site, domain)`` pair."""

    site: str
    domain: str
    success: int
    cancels: int
    all: int
    ratio: float
    cancel_percent: float


class ImapCredentials(TypedDict):
    """IMAP connection credentials returned with long-term email orders and lookups."""

    password: str
    link: str
    port: str | int


class LongliveDomainQuantity(TypedDict):
    """Domain availability and price for long-term emails."""

    count: int
    price: float


class LongliveEmailItem(TypedDict):
    """Single purchased long-term email entry."""

    id: int
    email: str
    imap: ImapCredentials


class LongliveOrderResponse(TypedDict):
    """Response from ordering long-term emails."""

    status: str
    count: int
    emails: list[LongliveEmailItem]
    total_price: float


class LongliveHistoryItem(TypedDict):
    """Single entry in the long-term email history response."""

    alive: bool
    messages: Any
    id: int
    imap: ImapCredentials
    price: float
    email: str
    received_at: int


class LongliveLastMessage(TypedDict):
    """Message item returned by ``/longlive-email/getlastmessages``."""

    subject: str
    message: str
    created_at: str | int


class LongliveMessageItem(TypedDict):
    """Item returned by ``/longlive-email/getmessages`` and ``/longlive-email/findemail``."""

    id: str | int
    email: str
    imap: ImapCredentials
    created_at: str | int
