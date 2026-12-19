from typing import Any


class LztMarketError(Exception):
    """Base exception for all Lolzteam Market API errors."""

    def __init__(
        self,
        message: str,
        status_code: int | None = None,
        errors: list[str] | None = None,
        rate_limit_reset: float | None = None,
        response_body: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.errors = errors or []
        self.rate_limit_reset = rate_limit_reset
        self.response_body = response_body

    def __str__(self) -> str:
        if self.status_code:
            return f"[{self.status_code}] {self.message}"
        return self.message


class LztMarketUnauthorizedError(LztMarketError):
    """Raised on 401 Unauthorized (invalid or expired access token)."""


class LztMarketForbiddenError(LztMarketError):
    """Raised on 403 Forbidden (insufficient permissions or scope)."""


class LztMarketNotFoundError(LztMarketError):
    """Raised on 404 Not Found."""


class LztMarketRateLimitError(LztMarketError):
    """Raised on 429 Too Many Requests."""


def create_lzt_market_error(
    status_code: int | None = None,
    data: Any = None,
    fallback_message: str = "Lolzteam Market API error",
    rate_limit_reset_header: str | None = None,
) -> LztMarketError:
    """Create the appropriate LztMarketError instance from HTTP status, payload, and headers."""
    errors: list[str] = []
    message = fallback_message

    if isinstance(data, str) and data.strip():
        message = data.strip()
    elif isinstance(data, dict):
        raw_errors = data.get("errors")
        if isinstance(raw_errors, list):
            errors = [e for e in raw_errors if isinstance(e, str) and e.strip()]
            if errors:
                message = "; ".join(errors)
        elif isinstance(data.get("error"), str) and data["error"].strip():
            message = data["error"].strip()
            errors = [message]

    rate_limit_reset: float | None = None
    if rate_limit_reset_header is not None:
        try:
            rate_limit_reset = float(rate_limit_reset_header)
        except ValueError:
            rate_limit_reset = None

    if status_code == 401:
        cls: type[LztMarketError] = LztMarketUnauthorizedError
    elif status_code == 403:
        cls = LztMarketForbiddenError
    elif status_code == 404:
        cls = LztMarketNotFoundError
    elif status_code == 429:
        cls = LztMarketRateLimitError
    else:
        cls = LztMarketError

    return cls(
        message=message,
        status_code=status_code,
        errors=errors,
        rate_limit_reset=rate_limit_reset,
        response_body=data,
    )
