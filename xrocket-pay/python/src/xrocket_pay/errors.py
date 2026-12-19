from typing import Any


class XRocketPayError(Exception):
    """Base exception for all xRocket Pay API v1 errors."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        code: str | None = None,
        response_body: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.response_body = response_body

    def __str__(self) -> str:
        if self.status_code is not None:
            return f"[{self.status_code}] {self.message}"
        return self.message


class XRocketUnauthorizedError(XRocketPayError):
    """Raised on 401 Unauthorized."""


class XRocketForbiddenError(XRocketPayError):
    """Raised on 403 Forbidden."""


class XRocketNotFoundError(XRocketPayError):
    """Raised on 404 Not Found."""


class XRocketRateLimitError(XRocketPayError):
    """Raised on 429 Too Many Requests."""


def create_xrocket_pay_error(
    status_code: int | None = None,
    data: Any = None,
    fallback_message: str = "xRocket Pay API error",
) -> XRocketPayError:
    """Create the appropriate XRocketPayError subclass from HTTP status and payload."""
    message = fallback_message
    code: str | None = None

    if isinstance(data, str) and data.strip():
        message = data.strip()
    elif isinstance(data, dict):
        raw_msg = data.get("message")
        if isinstance(raw_msg, str) and raw_msg.strip():
            message = raw_msg.strip()
        elif isinstance(raw_msg, list) and raw_msg:
            message = "; ".join(str(x) for x in raw_msg)
        elif isinstance(data.get("error"), str) and data["error"].strip():
            message = data["error"].strip()
        raw_code = data.get("code")
        if isinstance(raw_code, str) and raw_code.strip():
            code = raw_code.strip()

    if status_code == 401:
        cls: type[XRocketPayError] = XRocketUnauthorizedError
    elif status_code == 403:
        cls = XRocketForbiddenError
    elif status_code == 404:
        cls = XRocketNotFoundError
    elif status_code == 429:
        cls = XRocketRateLimitError
    else:
        cls = XRocketPayError

    return cls(
        message=message,
        status_code=status_code,
        code=code,
        response_body=data,
    )
