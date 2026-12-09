"""Error classes for the AnyMessage API client."""

from __future__ import annotations

from typing import Any


class AnyMessageError(Exception):
    """Base error class for all errors originating from the AnyMessage API."""

    def __init__(
        self,
        message: str,
        *,
        value: str | None = None,
        status_code: int | None = None,
        response_body: Any = None,
    ) -> None:
        super().__init__(message)
        self.value = value
        self.status_code = status_code
        self.response_body = response_body


class AnyMessageAuthError(AnyMessageError):
    """Raised when the API token is missing or invalid (``value == 'token'``)."""


class AnyMessageBalanceError(AnyMessageError):
    """Raised when account balance is insufficient (``value == 'no balance'``)."""


class AnyMessageNoEmailsError(AnyMessageError):
    """Raised when no emails are available for the requested site/domain."""


class AnyMessageWaitMessageError(AnyMessageError):
    """Raised when the email message has not arrived yet (``value == 'wait message'``)."""


class AnyMessageActivationError(AnyMessageError):
    """Raised for activation state errors (e.g. ``no activation``, ``activation canceled``)."""


class AnyMessageRatioBlockError(AnyMessageError):
    """Raised when activation rate blocking is triggered (``value == 'ratio block'``)."""


class AnyMessageValidationError(AnyMessageError):
    """Raised when a request parameter is invalid."""


def create_anymessage_error(
    data: Any = None,
    status_code: int | None = None,
    fallback_message: str = "AnyMessage API error",
) -> AnyMessageError:
    """Create the appropriate :class:`AnyMessageError` subclass from an API payload."""
    value: str | None = None
    message = fallback_message

    if isinstance(data, str) and data.strip():
        message = data.strip()
    elif isinstance(data, dict):
        raw_value = data.get("value")
        if isinstance(raw_value, str) and raw_value.strip():
            value = raw_value.strip()
            message = f"AnyMessage error: {value}"
        elif isinstance(data.get("message"), str) and data["message"].strip():
            message = data["message"].strip()
        elif isinstance(data.get("error"), str) and data["error"].strip():
            value = data["error"].strip()
            message = f"AnyMessage error: {value}"

    kwargs = {"value": value, "status_code": status_code, "response_body": data}

    if value == "token":
        return AnyMessageAuthError(message, **kwargs)
    if value == "no balance":
        return AnyMessageBalanceError(message, **kwargs)
    if value == "no emails":
        return AnyMessageNoEmailsError(message, **kwargs)
    if value == "wait message":
        return AnyMessageWaitMessageError(message, **kwargs)
    if value == "ratio block":
        return AnyMessageRatioBlockError(message, **kwargs)
    if value in (
        "no activation",
        "activation canceled",
        "activation already canceled",
        "email banned",
    ):
        return AnyMessageActivationError(message, **kwargs)
    if value in ("site", "domain"):
        return AnyMessageValidationError(message, **kwargs)

    return AnyMessageError(message, **kwargs)
