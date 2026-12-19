from typing import Any


class CryptoPayError(Exception):
    """Raised when the Crypto Pay API returns ``ok: false`` or an HTTP error."""

    def __init__(
        self,
        message: str,
        *,
        code: int | None = None,
        error_name: str | None = None,
        status_code: int | None = None,
        response_body: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.error_name = error_name
        self.status_code = status_code
        self.response_body = response_body

    def __str__(self) -> str:
        if self.code is not None:
            return f"[{self.code}] {self.message}"
        return self.message


def create_crypto_pay_error(
    status_code: int | None = None,
    data: Any = None,
    fallback_message: str = "Crypto Pay API error",
) -> CryptoPayError:
    """Create a CryptoPayError from an HTTP status and response body."""
    code = status_code
    error_name: str | None = None
    message = fallback_message

    if isinstance(data, dict):
        err = data.get("error")
        if isinstance(err, dict):
            if isinstance(err.get("code"), int):
                code = err["code"]
            if isinstance(err.get("name"), str) and err["name"].strip():
                error_name = err["name"].strip()
                message = error_name
    elif isinstance(data, str) and data.strip():
        message = data.strip()

    return CryptoPayError(
        message=message,
        code=code,
        error_name=error_name,
        status_code=status_code,
        response_body=data,
    )
