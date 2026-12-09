"""AnyMessage Python API client."""

from .client import DEFAULT_BASE_URL, AnyMessage
from .errors import (
    AnyMessageActivationError,
    AnyMessageAuthError,
    AnyMessageBalanceError,
    AnyMessageError,
    AnyMessageNoEmailsError,
    AnyMessageRatioBlockError,
    AnyMessageValidationError,
    AnyMessageWaitMessageError,
    create_anymessage_error,
)
from .types import (
    EmailMessage,
    EmailOrder,
    ImapCredentials,
    LongliveDomainQuantity,
    LongliveEmailItem,
    LongliveHistoryItem,
    LongliveLastMessage,
    LongliveMessageItem,
    LongliveOrderResponse,
    RatioItem,
    StatusResponse,
)

__all__ = [
    "AnyMessage",
    "AnyMessageActivationError",
    "AnyMessageAuthError",
    "AnyMessageBalanceError",
    "AnyMessageError",
    "AnyMessageNoEmailsError",
    "AnyMessageRatioBlockError",
    "AnyMessageValidationError",
    "AnyMessageWaitMessageError",
    "DEFAULT_BASE_URL",
    "EmailMessage",
    "EmailOrder",
    "ImapCredentials",
    "LongliveDomainQuantity",
    "LongliveEmailItem",
    "LongliveHistoryItem",
    "LongliveLastMessage",
    "LongliveMessageItem",
    "LongliveOrderResponse",
    "RatioItem",
    "StatusResponse",
    "create_anymessage_error",
]
