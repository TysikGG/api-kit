from typing import Any


class Q2IPError(Exception):
    """Base exception for all q2ip.com API errors."""

    def __init__(
        self,
        message: str,
        status_code: int | None = None,
        api_code: str | None = None,
        retry_after: float | None = None,
        response_body: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.api_code = api_code
        self.retry_after = retry_after
        self.response_body = response_body

    def __str__(self) -> str:
        if self.status_code:
            return f"[{self.status_code}] {self.message}"
        return self.message


class Q2IPUnauthorizedError(Q2IPError):
    """Raised on 401 Unauthorized (missing or invalid Bearer token)."""


class Q2IPRateLimitError(Q2IPError):
    """Raised on 429 Too Many Requests."""


def create_q2ip_error(
    status_code: int | None = None,
    data: Any = None,
    fallback_message: str = "q2ip API error",
    retry_after_header: str | None = None,
) -> Q2IPError:
    """Creates the appropriate Q2IPError instance from HTTP status, headers, and payload."""
    message = fallback_message
    api_code: str | None = None

    if isinstance(data, str) and data.strip():
        message = data.strip()
    elif isinstance(data, dict):
        raw_msg = data.get("error") or data.get("message")
        if isinstance(raw_msg, str) and raw_msg.strip():
            message = raw_msg.strip()
        raw_code = data.get("code")
        if isinstance(raw_code, str) and raw_code.strip():
            api_code = raw_code.strip()

    retry_after: float | None = None
    if retry_after_header is not None:
        try:
            retry_after = float(retry_after_header)
        except ValueError:
            retry_after = None

    if status_code == 401 or api_code == "unauthorized":
        cls: type[Q2IPError] = Q2IPUnauthorizedError
    elif status_code == 429:
        cls = Q2IPRateLimitError
    else:
        cls = Q2IPError

    return cls(
        message=message,
        status_code=status_code,
        api_code=api_code,
        retry_after=retry_after,
        response_body=data,
    )
