from typing import Any


class ProxyMarketError(Exception):
    """Base exception for all Proxy Market API errors."""

    def __init__(
        self,
        message: str,
        status_code: int | None = None,
        api_code: int | str | None = None,
        api_status: int | None = None,
        response_body: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.api_code = api_code
        self.api_status = api_status
        self.response_body = response_body

    def __str__(self) -> str:
        code = self.status_code or self.api_status
        if code:
            return f"[{code}] {self.message}"
        return self.message


class ProxyMarketBadRequestError(ProxyMarketError):
    """Raised on 400 Bad Request (invalid parameters or unsupported operation)."""


class ProxyMarketForbiddenError(ProxyMarketError):
    """Raised on 403 Forbidden (invalid API key or access denied)."""


class ProxyMarketLowBalanceError(ProxyMarketError):
    """Raised when an operation fails with code ``LOW_BALANCE``."""

    def __init__(
        self,
        message: str = "Insufficient balance (LOW_BALANCE)",
        balance: float | None = None,
        status_code: int | None = 200,
        response_body: Any = None,
    ) -> None:
        super().__init__(
            message=message,
            status_code=status_code,
            api_code="LOW_BALANCE",
            response_body=response_body,
        )
        self.balance = balance


def create_proxy_market_error(
    status_code: int | None = None,
    data: Any = None,
    fallback_message: str = "Proxy Market API error",
) -> ProxyMarketError:
    """Creates the appropriate ProxyMarketError instance from HTTP status and payload."""
    message = fallback_message
    api_status: int | None = None
    api_code: int | str | None = None

    if isinstance(data, str) and data.strip():
        message = data.strip()
    elif isinstance(data, dict):
        raw_msg = data.get("message") or data.get("name")
        if isinstance(raw_msg, str) and raw_msg.strip():
            message = raw_msg.strip()
        if isinstance(data.get("status"), int):
            api_status = data["status"]
        raw_code = data.get("code")
        if isinstance(raw_code, (int, str)):
            api_code = raw_code

    if api_code == "LOW_BALANCE":
        raw_balance = data.get("balance") if isinstance(data, dict) else None
        balance = float(raw_balance) if isinstance(raw_balance, (int, float)) else None
        return ProxyMarketLowBalanceError(
            message=message,
            balance=balance,
            status_code=status_code,
            response_body=data,
        )

    effective_status = status_code or api_status
    error_classes: dict[int, type[ProxyMarketError]] = {
        400: ProxyMarketBadRequestError,
        403: ProxyMarketForbiddenError,
    }
    cls = (
        error_classes.get(effective_status, ProxyMarketError)
        if effective_status
        else ProxyMarketError
    )
    return cls(
        message=message,
        status_code=status_code,
        api_code=api_code,
        api_status=api_status,
        response_body=data,
    )
